import { Queue } from 'bullmq'
import { BullMQOtel } from 'bullmq-otel'
import { Redis } from 'ioredis'

import type { RedisOptions } from 'ioredis'
import type { SendMailEvent } from './types.js'

/**
 * @internal
 * Retrieves an environment variable from `process.env`.
 *
 * @param variableName - The name of the environment variable to retrieve.
 * @returns The value of the environment variable, or `undefined` if it's not set.
 */
function getEnv(variableName: string): string | undefined {
	if (typeof process !== 'undefined' && process.env?.[variableName]) {
		return process.env[variableName]
	}
	return undefined
}

/**
 * Represents the status of the Redis connection.
 */
export type ConnectionStatus = 'connecting' | 'ready' | 'closing' | 'end' | 'error'

/**
 * The `SendMail` class provides a client for queuing email-sending tasks
 * using BullMQ, backed by Redis. It handles the connection to Redis and
 * provides a simple interface to add email jobs to a queue.
 *
 * This class is designed to be used in environments where Redis is available
 * and is responsible for managing the underlying Redis connection and BullMQ queue.
 *
 * @example
 * ```typescript
 * import { SendMail } from './mail';
 *
 * // Create a new instance of the SendMail client
 * const mailer = new SendMail('email-queue');
 *
 * // Send an email
 * await mailer.send({
 *   principalId: 'user-123',
 *   organizationId: 'org-456',
 *   action: 'user-registration',
 *   emailDetails: {
 *     to: 'test@example.com',
 *     subject: 'Welcome!',
 *     html: '<p>Welcome to our platform!</p>',
 *   },
 * });
 *
 * // Close the connection when done
 * await mailer.closeConnection();
 * ```
 */
export class SendMail {
	/**
	 * The underlying Redis connection instance.
	 * @private
	 */
	private connection: Redis

	/**
	 * The name of the BullMQ queue used for sending emails.
	 * @private
	 */
	private queueName: string

	/**
	 * The BullMQ `Queue` instance.
	 * @private
	 */
	private bullmq_queue: Queue

	/**
	 * Constructs a new `SendMail` instance.
	 *
	 * @param queueName - The name of the BullMQ queue for sending emails.
	 * @param redisUrl - (Optional) The Redis connection URL. If not provided,
	 *   it falls back to the `MAIL_REDIS_URL` environment variable.
	 * @param redisConnectionOptions - (Optional) Additional options for the `ioredis` connection.
	 * @throws Will throw an error if the Redis URL is not provided and cannot be found in the environment variables.
	 */
	constructor(queueName: string, redisUrl?: string, redisConnectionOptions?: RedisOptions) {
		this.queueName = queueName
		const effectiveRedisUrl = redisUrl || getEnv('MAIL_REDIS_URL')

		if (!effectiveRedisUrl) {
			throw new Error(
				'Send Mail Service: Redis URL not provided and could not be found in environment variables (MAIL_REDIS_URL).'
			)
		}

		const defaultOptions: RedisOptions = { maxRetriesPerRequest: null }
		this.connection = new Redis(effectiveRedisUrl, {
			...defaultOptions,
			...redisConnectionOptions,
		})

		this.bullmq_queue = new Queue(this.queueName, {
			connection: this.connection,
			telemetry: new BullMQOtel(this.queueName, '0.1.0'),
		})

		this.connection.on('error', (err) => {
			console.error(`[SendMailPackage] Redis connection error for queue ${this.queueName}:`, err)
		})
	}

	/**
	 * Returns the current status of the Redis connection.
	 *
	 * @returns The current connection status as a {@link ConnectionStatus}.
	 */
	public getConnectionStatus(): ConnectionStatus {
		return this.connection.status as ConnectionStatus
	}

	/**
	 * Sends an email event to the BullMQ queue.
	 *
	 * This method adds a new job to the queue with the provided event details.
	 * It includes options to automatically remove the job from the queue upon
	 * completion or failure.
	 *
	 * @param eventDetails - The details of the email event to be sent.
	 * @throws Will throw an error if the job cannot be added to the queue.
	 */
	async send(eventDetails: SendMailEvent): Promise<void> {
		try {
			await this.bullmq_queue.add(this.queueName, eventDetails, {
				removeOnComplete: true, // These could also be configurable
				removeOnFail: true,
			})
		} catch (error) {
			console.error(`[SendMailPackage] Failed to add job to queue ${this.queueName}:`, error)
			throw new Error(`Failed to add job to queue ${this.queueName}.`)
		}
	}

	/**
	 * Closes the underlying Redis connection.
	 *
	 * This method should be called when the application is shutting down to gracefully
	 * close the connection to Redis. It checks if the connection is active before
	 * attempting to close it.
	 */
	async closeConnection(): Promise<void> {
		if (this.connection && this.connection.status === 'ready') {
			await this.connection.quit()
		}
	}
}
