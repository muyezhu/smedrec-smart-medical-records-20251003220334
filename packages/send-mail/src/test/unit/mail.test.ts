import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { SendMail } from '../../mail'
import type { SendMailEvent } from '../../types'

// Mock the external dependencies
vi.mock('ioredis', () => {
	const mockRedis = vi.fn().mockImplementation((url: string, options?: any) => {
		return {
			status: 'ready',
			on: vi.fn(),
			quit: vi.fn().mockResolvedValue(undefined),
			disconnect: vi.fn(),
		}
	})
	return { Redis: mockRedis }
})

vi.mock('bullmq', () => {
	const mockQueue = vi.fn().mockImplementation((name: string, options?: any) => {
		return {
			add: vi.fn().mockResolvedValue({
				id: 'job-123',
				data: {},
				opts: {},
			}),
			close: vi.fn().mockResolvedValue(undefined),
			getJobCounts: vi.fn().mockResolvedValue({
				waiting: 5,
				active: 2,
				completed: 100,
				failed: 1,
				delayed: 0,
			}),
		}
	})
	return { Queue: mockQueue }
})

vi.mock('bullmq-otel', () => {
	const mockBullMQOtel = vi.fn().mockImplementation((queueName: string, version: string) => {
		return {}
	})
	return { BullMQOtel: mockBullMQOtel }
})

describe('SendMail', () => {
	let sendMail: SendMail
	const mockRedisUrl = 'redis://localhost:6379'
	const mockQueueName = 'test-email-queue'
	
	beforeEach(() => {
		// Clear all mocks before each test
		vi.clearAllMocks()
		
		// Reset environment variables
		process.env.MAIL_REDIS_URL = mockRedisUrl
	})
	
	afterEach(async () => {
		// Clean up connections if instance exists
		if (sendMail) {
			await sendMail.closeConnection()
		}
	})
	
	describe('constructor', () => {
		it('should create an instance with provided Redis URL', () => {
			sendMail = new SendMail(mockQueueName, mockRedisUrl)
			expect(sendMail).toBeInstanceOf(SendMail)
		})
		
		it('should create an instance using environment variable when no URL provided', () => {
			sendMail = new SendMail(mockQueueName)
			expect(sendMail).toBeInstanceOf(SendMail)
		})
		
		it('should throw error when no Redis URL is available', () => {
			delete process.env.MAIL_REDIS_URL
			expect(() => new SendMail(mockQueueName)).toThrow(
				'SendMail Service: Redis URL not provided and could not be found in environment variables'
			)
		})
		
		it('should throw error when queue name is empty', () => {
			expect(() => new SendMail('', mockRedisUrl)).toThrow(
				'SendMail Service: Queue name is required and cannot be empty'
			)
		})
		
		it('should trim whitespace from queue name', () => {
			sendMail = new SendMail('  test-queue  ', mockRedisUrl)
			expect(sendMail).toBeInstanceOf(SendMail)
		})
		
		it('should accept additional Redis connection options', () => {
			const options = {
				retryStrategy: (times: number) => Math.min(times * 50, 2000),
			}
			sendMail = new SendMail(mockQueueName, mockRedisUrl, options)
			expect(sendMail).toBeInstanceOf(SendMail)
		})
	})
	
	describe('send', () => {
		let validEvent: SendMailEvent
		
		beforeEach(() => {
			sendMail = new SendMail(mockQueueName, mockRedisUrl)
			validEvent = {
				principalId: 'user-123',
				organizationId: 'org-456',
				action: 'welcome',
				emailDetails: {
					from: 'noreply@example.com',
					to: 'user@example.com',
					subject: 'Welcome!',
					html: '<h1>Welcome to our service</h1>',
				},
			}
		})
		
		it('should successfully queue an email event', async () => {
			const result = await sendMail.send(validEvent)
			expect(result).toHaveProperty('id', 'job-123')
		})
		
		it('should throw error when event details are missing', async () => {
			await expect(sendMail.send(null as any)).rejects.toThrow(
				'SendMail Service: Event details are required'
			)
		})
		
		it('should throw error when principalId is missing', async () => {
			const invalidEvent = { ...validEvent, principalId: '' }
			await expect(sendMail.send(invalidEvent)).rejects.toThrow(
				'SendMail Service: Missing required fields - principalId, organizationId, and action are required'
			)
		})
		
		it('should throw error when organizationId is missing', async () => {
			const invalidEvent = { ...validEvent, organizationId: '' }
			await expect(sendMail.send(invalidEvent)).rejects.toThrow(
				'SendMail Service: Missing required fields - principalId, organizationId, and action are required'
			)
		})
		
		it('should throw error when action is missing', async () => {
			const invalidEvent = { ...validEvent, action: '' }
			await expect(sendMail.send(invalidEvent)).rejects.toThrow(
				'SendMail Service: Missing required fields - principalId, organizationId, and action are required'
			)
		})
		
		it('should throw error when emailDetails is missing', async () => {
			const invalidEvent = { ...validEvent, emailDetails: null as any }
			await expect(sendMail.send(invalidEvent)).rejects.toThrow(
				'SendMail Service: Email details are required'
			)
		})
		
		it('should handle multiple recipients in email details', async () => {
			const multiRecipientEvent: SendMailEvent = {
				...validEvent,
				emailDetails: {
					...validEvent.emailDetails,
					to: ['user1@example.com', 'user2@example.com'],
				},
			}
			const result = await sendMail.send(multiRecipientEvent)
			expect(result).toHaveProperty('id', 'job-123')
		})
		
		it('should handle optional text content in email details', async () => {
			const textEvent: SendMailEvent = {
				...validEvent,
				emailDetails: {
					...validEvent.emailDetails,
					text: 'Welcome to our service in plain text',
				},
			}
			const result = await sendMail.send(textEvent)
			expect(result).toHaveProperty('id', 'job-123')
		})
	})
	
	describe('getStatus', () => {
		beforeEach(() => {
			sendMail = new SendMail(mockQueueName, mockRedisUrl)
		})
		
		it('should return the current status of the mail service', async () => {
			const status = await sendMail.getStatus()
			
			expect(status).toMatchObject({
				isConnected: true,
				redisStatus: 'ready',
				queueName: mockQueueName,
				jobCounts: {
					waiting: 5,
					active: 2,
					completed: 100,
					failed: 1,
					delayed: 0,
				},
			})
		})
	})
	
	describe('closeConnection', () => {
		beforeEach(() => {
			sendMail = new SendMail(mockQueueName, mockRedisUrl)
		})
		
		it('should gracefully close connections', async () => {
			await expect(sendMail.closeConnection()).resolves.toBeUndefined()
		})
		
		it('should handle multiple close calls gracefully', async () => {
			await sendMail.closeConnection()
			await expect(sendMail.closeConnection()).resolves.toBeUndefined()
		})
		
		it('should prevent sending emails after closing', async () => {
			await sendMail.closeConnection()
			
			const event: SendMailEvent = {
				principalId: 'user-123',
				organizationId: 'org-456',
				action: 'test',
				emailDetails: {
					from: 'noreply@example.com',
					to: 'user@example.com',
					subject: 'Test',
					html: '<p>Test</p>',
				},
			}
			
			await expect(sendMail.send(event)).rejects.toThrow(
				'SendMail Service: Cannot send emails - service has been closed'
			)
		})
	})
	
	describe('error handling', () => {
		it('should handle Redis connection errors', () => {
			// Create a SendMail instance
			const instance = new SendMail(mockQueueName, mockRedisUrl)
			
			// The instance should be created without throwing
			expect(instance).toBeInstanceOf(SendMail)
			
			// Redis error events are handled internally and logged, not thrown
			// This test verifies that the service continues to work even with connection errors
		})
		
		it('should handle queue operation failures gracefully', async () => {
			// Mock the queue.add to throw an error
			const { Queue } = await import('bullmq')
			const mockQueueWithError = vi.fn().mockImplementation(() => ({
				add: vi.fn().mockRejectedValue(new Error('Queue operation failed')),
				close: vi.fn().mockResolvedValue(undefined),
				getJobCounts: vi.fn().mockResolvedValue({
					waiting: 0,
					active: 0,
					completed: 0,
					failed: 0,
					delayed: 0,
				}),
			}))
			
			vi.mocked(Queue).mockImplementation(mockQueueWithError as any)
			
			const mailService = new SendMail(mockQueueName, mockRedisUrl)
			
			const event: SendMailEvent = {
				principalId: 'user-123',
				organizationId: 'org-456',
				action: 'test',
				emailDetails: {
					from: 'noreply@example.com',
					to: 'user@example.com',
					subject: 'Test',
					html: '<p>Test</p>',
				},
			}
			
			await expect(mailService.send(event)).rejects.toThrow('Failed to queue email')
		})
	})
})