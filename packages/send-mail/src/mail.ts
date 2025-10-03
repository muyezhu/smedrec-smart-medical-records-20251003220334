import { Queue } from 'bullmq'
import { BullMQOtel } from 'bullmq-otel'
import { Redis } from 'ioredis'

import type { RedisOptions } from 'ioredis'
import type { Job } from 'bullmq'
import type { SendMailEvent } from './types.js'

/**
 * Safely retrieves an environment variable value.
 * This function provides compatibility across different JavaScript runtime environments.
 * 
 * @param {string} variableName - The name of the environment variable to retrieve
 * @returns {string | undefined} The value of the environment variable if it exists, undefined otherwise
 * @private
 */
function getEnv(variableName: string): string | undefined {
	// Check Node.js process.env
	if (typeof process !== 'undefined' && process.env && process.env[variableName]) {
		return process.env[variableName]
	}
	return undefined
}

/**
 * SendMail service for managing email queue operations.
 * 
 * This class provides a high-level interface for sending emails through a BullMQ queue
 * backed by Redis. It handles:
 * - Queue initialization with OpenTelemetry instrumentation
 * - Redis connection management
 * - Email job creation and submission
 * - Graceful shutdown of connections
 * 
 * @class SendMail
 * @example
 * ```typescript
 * const mailService = new SendMail('email-queue');
 * await mailService.send({
 *   principalId: 'user-123',
 *   organizationId: 'org-456',
 *   action: 'welcome',
 *   emailDetails: {
 *     to: 'user@example.com',
 *     subject: 'Welcome!',
 *     html: '<h1>Welcome to our service</h1>'
 *   }
 * });
 * ```
 */
export class SendMail {
	/** Redis connection instance for queue operations */
	private connection: Redis
	
	/** Name of the BullMQ queue used for email processing */
	private queueName: string
	
	/** BullMQ Queue instance for managing email jobs */
	private bullmq_queue: Queue<SendMailEvent>
	
	/** Flag to track if the service has been properly closed */
	private isClosed = false

	/**
	 * Constructs a SendMail service instance.
	 * 
	 * @param {string} queueName - The name of the BullMQ queue for email processing
	 * @param {string} [redisUrl] - Optional Redis connection URL. Falls back to MAIL_REDIS_URL environment variable
	 * @param {RedisOptions} [redisConnectionOptions] - Optional additional IORedis connection configuration
	 * 
	 * @throws {Error} Throws an error if no Redis URL is provided and MAIL_REDIS_URL environment variable is not set
	 * @throws {Error} May throw connection errors if Redis is unreachable during initialization
	 */
	constructor(queueName: string, redisUrl?: string, redisConnectionOptions?: RedisOptions) {
		// Validate queue name
		if (!queueName || queueName.trim().length === 0) {
			throw new Error(
				'SendMail Service: Queue name is required and cannot be empty.'
			)
		}
		
		this.queueName = queueName.trim()
		const effectiveRedisUrl = redisUrl || getEnv('MAIL_REDIS_URL')

		if (!effectiveRedisUrl) {
			throw new Error(
				'SendMail Service: Redis URL not provided and could not be found in environment variables (MAIL_REDIS_URL).'
			)
		}

		// Configure Redis connection with sensible defaults
		const defaultOptions: RedisOptions = { 
			maxRetriesPerRequest: null, // Required by BullMQ
			enableReadyCheck: true,
			reconnectOnError: (err) => {
				// Reconnect on READONLY errors (useful for Redis Sentinel/Cluster)
				const targetError = 'READONLY'
				if (err.message.includes(targetError)) {
					return true
				}
				return false
			}
		}
		
		try {
			this.connection = new Redis(effectiveRedisUrl, {
				...defaultOptions,
				...redisConnectionOptions,
			})
		} catch (error) {
			throw new Error(
				`SendMail Service: Failed to initialize Redis connection - ${error instanceof Error ? error.message : String(error)}`
			)
		}

		// Initialize BullMQ queue with OpenTelemetry instrumentation
		try {
			this.bullmq_queue = new Queue<SendMailEvent>(this.queueName, {
				connection: this.connection,
				telemetry: new BullMQOtel(this.queueName, '0.1.0'),
				defaultJobOptions: {
					attempts: 3, // Retry failed jobs up to 3 times
					backoff: {
						type: 'exponential',
						delay: 2000, // Start with 2 second delay
					},
					removeOnComplete: {
						age: 3600, // Keep completed jobs for 1 hour
						count: 100, // Keep max 100 completed jobs
					},
					removeOnFail: {
						age: 24 * 3600, // Keep failed jobs for 24 hours for debugging
					},
				},
			})
		} catch (error) {
			throw new Error(
				`SendMail Service: Failed to initialize BullMQ queue - ${error instanceof Error ? error.message : String(error)}`
			)
		}

		// Set up Redis connection event handlers
		this.connection.on('error', (err) => {
			console.error(`[SendMail] Redis connection error for queue "${this.queueName}":`, err)
			// Emit custom event that consumer applications can listen to
			// Note: This is a custom event pattern, not a standard Node.js signal
			if (typeof process !== 'undefined' && typeof process.emit === 'function') {
				// Use process.emit with a type assertion for custom events
				(process as any).emit('sendmail:redis:error', { queue: this.queueName, error: err })
			}
		})
		
		this.connection.on('connect', () => {
			console.log(`[SendMail] Redis connected successfully for queue "${this.queueName}"`)
		})
		
		this.connection.on('reconnecting', (delay: number) => {
			console.log(`[SendMail] Redis reconnecting for queue "${this.queueName}" after ${delay}ms`)
		})
	}

	/**
	 * Sends an email event to the processing queue.
	 * 
	 * This method adds an email job to the BullMQ queue for asynchronous processing.
	 * The job will be retried automatically on failure according to the default job options.
	 *
	 * @param {SendMailEvent} eventDetails - The email event details to be queued
	 * @returns {Promise<Job<SendMailEvent>>} A promise that resolves to the created job instance
	 * 
	 * @throws {Error} Throws an error if the service has been closed
	 * @throws {Error} Throws an error if eventDetails validation fails
	 * @throws {Error} May throw BullMQ-specific errors if queue operations fail
	 * 
	 * @example
	 * ```typescript
	 * const job = await mailService.send({
	 *   principalId: 'user-123',
	 *   organizationId: 'org-456',
	 *   action: 'password-reset',
	 *   emailDetails: {
	 *     to: 'user@example.com',
	 *     subject: 'Reset Your Password',
	 *     html: '<p>Click here to reset...</p>'
	 *   }
	 * });
	 * console.log('Email queued with job ID:', job.id);
	 * ```
	 */
	async send(eventDetails: SendMailEvent): Promise<Job<SendMailEvent>> {
		// Check if service is closed
		if (this.isClosed) {
			throw new Error('SendMail Service: Cannot send emails - service has been closed')
		}
		
		// Validate required fields
		if (!eventDetails) {
			throw new Error('SendMail Service: Event details are required')
		}
		
		if (!eventDetails.principalId || !eventDetails.organizationId || !eventDetails.action) {
			throw new Error(
				'SendMail Service: Missing required fields - principalId, organizationId, and action are required'
			)
		}
		
		if (!eventDetails.emailDetails) {
			throw new Error('SendMail Service: Email details are required')
		}
		
		try {
			// Add job to queue with a unique job ID based on timestamp and random value
			const jobId = `${this.queueName}-${Date.now()}-${Math.random().toString(36).substring(7)}`
			
			const job = await this.bullmq_queue.add(
				this.queueName, 
				eventDetails, 
				{
					jobId,
					// Job-specific options can override defaults if needed
					delay: 0, // Process immediately by default
				}
			)
			
			console.log(`[SendMail] Email job ${job.id} queued successfully for action: ${eventDetails.action}`)
			return job
		} catch (error) {
			const errorMessage = error instanceof Error ? error.message : String(error)
			console.error(`[SendMail] Failed to queue email job:`, errorMessage)
			throw new Error(`SendMail Service: Failed to queue email - ${errorMessage}`)
		}
	}

	/**
	 * Gets the current status of the mail service.
	 * 
	 * @returns {Object} Status information including connection state and queue metrics
	 */
	async getStatus(): Promise<{
		isConnected: boolean
		redisStatus: string
		queueName: string
		jobCounts: {
			waiting: number
			active: number
			completed: number
			failed: number
			delayed: number
		}
	}> {
		const jobCounts = await this.bullmq_queue.getJobCounts(
			'waiting',
			'active',
			'completed',
			'failed',
			'delayed'
		)
		
		return {
			isConnected: this.connection.status === 'ready',
			redisStatus: this.connection.status,
			queueName: this.queueName,
			jobCounts: {
				waiting: jobCounts.waiting || 0,
				active: jobCounts.active || 0,
				completed: jobCounts.completed || 0,
				failed: jobCounts.failed || 0,
				delayed: jobCounts.delayed || 0,
			},
		}
	}
	
	/**
	 * Gracefully closes the Redis connection and cleans up resources.
	 * 
	 * Call this method when the application is shutting down to ensure
	 * all pending operations are completed and connections are properly closed.
	 * 
	 * @returns {Promise<void>} A promise that resolves when the connection is closed
	 * 
	 * @example
	 * ```typescript
	 * // In your application shutdown handler
	 * process.on('SIGTERM', async () => {
	 *   await mailService.closeConnection();
	 *   process.exit(0);
	 * });
	 * ```
	 */
	async closeConnection(): Promise<void> {
		if (this.isClosed) {
			console.log('[SendMail] Service already closed')
			return
		}
		
		try {
			// Mark as closed to prevent new operations
			this.isClosed = true
			
			// Close the queue first (this will wait for current jobs to finish processing)
			if (this.bullmq_queue) {
				await this.bullmq_queue.close()
				console.log(`[SendMail] Queue "${this.queueName}" closed successfully`)
			}
			
			// Then close the Redis connection
			if (this.connection && this.connection.status !== 'end') {
				await this.connection.quit()
				console.log(`[SendMail] Redis connection for queue "${this.queueName}" closed successfully`)
			}
		} catch (error) {
			console.error('[SendMail] Error during connection cleanup:', error)
			// Force disconnect if graceful shutdown fails
			if (this.connection) {
				this.connection.disconnect()
			}
			throw error
		}
	}
}
