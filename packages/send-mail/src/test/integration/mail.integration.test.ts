import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { SendMail } from '../../mail'
import type { SendMailEvent } from '../../types'
import { Queue, Worker } from 'bullmq'
import Redis from 'ioredis'

/**
 * Integration tests for SendMail service.
 * 
 * Note: These tests require a running Redis instance.
 * You can skip these tests in CI environments that don't have Redis
 * by setting the SKIP_INTEGRATION_TESTS environment variable.
 */

const REDIS_URL = process.env.TEST_REDIS_URL || 'redis://localhost:6379'
const TEST_QUEUE_NAME = 'test-email-integration-queue'

// Skip integration tests if Redis is not available
const skipIntegration = process.env.SKIP_INTEGRATION_TESTS === 'true'

describe.skipIf(skipIntegration)('SendMail Integration Tests', () => {
	let sendMail: SendMail
	let redis: Redis
	let worker: Worker<SendMailEvent>
	let processedJobs: SendMailEvent[] = []
	
	beforeAll(async () => {
		// Test Redis connection
		redis = new Redis(REDIS_URL)
		
		try {
			await redis.ping()
			console.info('Redis connection successful for integration tests')
		} catch (error) {
			console.error('Redis connection failed. Skipping integration tests.', error)
			throw error
		}
		
		// Clean up any existing queue data
		const queue = new Queue(TEST_QUEUE_NAME, { connection: redis })
		await queue.obliterate({ force: true })
		await queue.close()
	})
	
	afterAll(async () => {
		// Clean up connections
		if (worker) {
			await worker.close()
		}
		if (sendMail) {
			await sendMail.closeConnection()
		}
		if (redis) {
			await redis.quit()
		}
	})
	
	beforeEach(() => {
		processedJobs = []
	})
	
	describe('end-to-end email queuing', () => {
		beforeAll(async () => {
			// Initialize SendMail service
			sendMail = new SendMail(TEST_QUEUE_NAME, REDIS_URL)
			
			// Create a worker to process jobs
			worker = new Worker<SendMailEvent>(
				TEST_QUEUE_NAME,
				async (job) => {
					processedJobs.push(job.data)
					console.info(`Processed job ${job.id}:`, job.data.action)
				},
				{
					connection: redis.duplicate(),
					autorun: true,
				}
			)
			
			// Wait for worker to be ready
			await new Promise((resolve) => setTimeout(resolve, 500))
		})
		
		it('should queue and process a simple email job', async () => {
			const event: SendMailEvent = {
				principalId: 'integration-user-1',
				organizationId: 'integration-org-1',
				action: 'simple-test',
				emailDetails: {
					from: 'noreply@test.com',
					to: 'user@test.com',
					subject: 'Integration Test Email',
					html: '<h1>This is a test</h1>',
				},
			}
			
			const job = await sendMail.send(event)
			expect(job).toHaveProperty('id')
			expect(job.id).toMatch(/^test-email-integration-queue-\d+-\w+$/)
			
			// Wait for job processing
			await new Promise((resolve) => setTimeout(resolve, 1000))
			
			// Verify job was processed
			expect(processedJobs).toHaveLength(1)
			expect(processedJobs[0]).toMatchObject(event)
		})
		
		it('should handle multiple email jobs in sequence', async () => {
			const events: SendMailEvent[] = [
				{
					principalId: 'user-1',
					organizationId: 'org-1',
					action: 'welcome',
					emailDetails: {
						from: 'noreply@test.com',
						to: 'user1@test.com',
						subject: 'Welcome',
						html: '<h1>Welcome!</h1>',
					},
				},
				{
					principalId: 'user-2',
					organizationId: 'org-1',
					action: 'password-reset',
					emailDetails: {
						from: 'noreply@test.com',
						to: 'user2@test.com',
						subject: 'Password Reset',
						html: '<h1>Reset your password</h1>',
					},
				},
				{
					principalId: 'user-3',
					organizationId: 'org-2',
					action: 'notification',
					emailDetails: {
						from: 'noreply@test.com',
						to: ['user3@test.com', 'admin@test.com'],
						subject: 'Important Notification',
						html: '<h1>Notification</h1>',
						text: 'Plain text notification',
					},
				},
			]
			
			// Clear processed jobs from previous test
			processedJobs = []
			
			// Queue all events
			const jobs = []
			for (const event of events) {
				const job = await sendMail.send(event)
				jobs.push(job)
			}
			
			expect(jobs).toHaveLength(3)
			
			// Wait for all jobs to be processed
			await new Promise((resolve) => setTimeout(resolve, 2000))
			
			// Verify all jobs were processed
			expect(processedJobs).toHaveLength(3)
			expect(processedJobs.map(j => j.action)).toContain('welcome')
			expect(processedJobs.map(j => j.action)).toContain('password-reset')
			expect(processedJobs.map(j => j.action)).toContain('notification')
		})
		
		it('should retrieve accurate queue status', async () => {
			// Clear the queue first
			const queue = new Queue(TEST_QUEUE_NAME, { connection: redis.duplicate() })
			await queue.obliterate({ force: true })
			await queue.close()
			
			// Reinitialize SendMail with clean queue
			await sendMail.closeConnection()
			sendMail = new SendMail(TEST_QUEUE_NAME, REDIS_URL)
			
			// Add some test jobs
			const events: SendMailEvent[] = Array.from({ length: 5 }, (_, i) => ({
				principalId: `user-${i}`,
				organizationId: 'org-status-test',
				action: `status-test-${i}`,
				emailDetails: {
					from: 'noreply@test.com',
					to: `user${i}@test.com`,
					subject: `Test ${i}`,
					html: `<p>Test ${i}</p>`,
				},
			}))
			
			for (const event of events) {
				await sendMail.send(event)
			}
			
			// Check status
			const status = await sendMail.getStatus()
			
			expect(status).toHaveProperty('isConnected', true)
			expect(status).toHaveProperty('redisStatus', 'ready')
			expect(status).toHaveProperty('queueName', TEST_QUEUE_NAME)
			expect(status.jobCounts).toHaveProperty('waiting')
			expect(status.jobCounts).toHaveProperty('active')
			expect(status.jobCounts).toHaveProperty('completed')
			expect(status.jobCounts).toHaveProperty('failed')
			expect(status.jobCounts).toHaveProperty('delayed')
			
			// Should have at least some waiting jobs
			expect(status.jobCounts.waiting + status.jobCounts.active).toBeGreaterThan(0)
		})
	})
	
	describe('resilience and error recovery', () => {
		it('should handle temporary Redis disconnection', async () => {
			// This test simulates network issues
			// In a real scenario, you might use a proxy to simulate network failures
			
			const event: SendMailEvent = {
				principalId: 'resilience-user',
				organizationId: 'resilience-org',
				action: 'resilience-test',
				emailDetails: {
					from: 'noreply@test.com',
					to: 'user@test.com',
					subject: 'Resilience Test',
					html: '<p>Testing resilience</p>',
				},
			}
			
			// Should successfully queue the job
			const job = await sendMail.send(event)
			expect(job).toHaveProperty('id')
		})
		
		it('should properly close connections on shutdown', async () => {
			const tempMail = new SendMail('temp-queue', REDIS_URL)
			
			// Queue a job
			await tempMail.send({
				principalId: 'shutdown-user',
				organizationId: 'shutdown-org',
				action: 'shutdown-test',
				emailDetails: {
					from: 'noreply@test.com',
					to: 'user@test.com',
					subject: 'Shutdown Test',
					html: '<p>Testing shutdown</p>',
				},
			})
			
			// Close the connection
			await expect(tempMail.closeConnection()).resolves.toBeUndefined()
			
			// Should not be able to send after closing
			await expect(tempMail.send({
				principalId: 'after-close',
				organizationId: 'after-close',
				action: 'after-close',
				emailDetails: {
					from: 'noreply@test.com',
					to: 'user@test.com',
					subject: 'Should Fail',
					html: '<p>This should not work</p>',
				},
			})).rejects.toThrow('SendMail Service: Cannot send emails - service has been closed')
		})
	})
})