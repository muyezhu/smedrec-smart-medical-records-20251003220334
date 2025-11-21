import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest'
import { Redis } from 'ioredis'
import { SendMail } from './mail'
import type { SendMailEvent } from './types'

const mockQueueInstance = {
	add: vi.fn(),
	close: vi.fn(),
}

vi.mock('ioredis', () => {
	const Redis = vi.fn(() => ({
		on: vi.fn(),
		quit: vi.fn(),
		status: 'ready',
	}))
	return { Redis }
})

vi.mock('bullmq', () => ({
	Queue: vi.fn().mockImplementation(() => mockQueueInstance),
}))

vi.mock('bullmq-otel', () => ({
	BullMQOtel: vi.fn().mockImplementation(() => ({})),
}))

describe('SendMail', () => {
	const queueName = 'test-queue'
	const redisUrl = 'redis://localhost:6379'
	const eventDetails: SendMailEvent = {
		principalId: 'user-123',
		organizationId: 'org-456',
		action: 'test-action',
		emailDetails: {
			to: 'test@example.com',
			subject: 'Test Email',
			html: '<p>This is a test email.</p>',
		},
	}

	beforeEach(() => {
		vi.clearAllMocks()
		mockQueueInstance.add.mockClear().mockResolvedValue(undefined)
		mockQueueInstance.close.mockClear()
		delete process.env.MAIL_REDIS_URL
	})

	afterEach(() => {
		vi.restoreAllMocks()
	})

	it('should throw an error if no Redis URL is provided', () => {
		expect(() => new SendMail(queueName)).toThrow(
			'Send Mail Service: Redis URL not provided and could not be found in environment variables (MAIL_REDIS_URL).'
		)
	})

	it('should create an instance using the provided Redis URL', () => {
		const mailer = new SendMail(queueName, redisUrl)
		expect(mailer).toBeInstanceOf(SendMail)
		expect(Redis).toHaveBeenCalledWith(redisUrl, { maxRetriesPerRequest: null })
	})

	it('should create an instance using the environment variable if no URL is provided', () => {
		process.env.MAIL_REDIS_URL = redisUrl
		const mailer = new SendMail(queueName)
		expect(mailer).toBeInstanceOf(SendMail)
		expect(Redis).toHaveBeenCalledWith(redisUrl, { maxRetriesPerRequest: null })
	})

	it('should add a job to the BullMQ queue when send is called', async () => {
		const mailer = new SendMail(queueName, redisUrl)
		// Directly replace the internal queue instance with our mock
		;(mailer as any).bullmq_queue = mockQueueInstance

		await mailer.send(eventDetails)

		expect(mockQueueInstance.add).toHaveBeenCalledWith(queueName, eventDetails, {
			removeOnComplete: true,
			removeOnFail: true,
		})
	})

	it('should throw an error if adding a job to the queue fails', async () => {
		const mailer = new SendMail(queueName, redisUrl)
		// Directly replace the internal queue instance with our mock
		;(mailer as any).bullmq_queue = mockQueueInstance

		const mockError = new Error('Queueing failed')
		mockQueueInstance.add.mockRejectedValue(mockError)

		await expect(mailer.send(eventDetails)).rejects.toThrow('Failed to add job to queue test-queue.')
		expect(mockQueueInstance.add).toHaveBeenCalledWith(queueName, eventDetails, {
			removeOnComplete: true,
			removeOnFail: true,
		})
	})

	it('should get the connection status', () => {
		const mailer = new SendMail(queueName, redisUrl)
		const status = mailer.getConnectionStatus()
		expect(status).toBe('ready')
	})

	it('should close the Redis connection', async () => {
		const mailer = new SendMail(queueName, redisUrl)
		const connection = (mailer as any).connection

		await mailer.closeConnection()
		expect(connection.quit).toHaveBeenCalled()
	})
})