import { Queue } from 'bullmq'
import { BullMQOtel } from 'bullmq-otel'
import { Redis } from 'ioredis'

import type { RedisOptions } from 'ioredis'
import type { SendMailEvent } from './types.js'

/**
 * Retrieves an environment variable when running in Node.js.
 *
 * A small helper is used so that the package can be safely imported in
 * environments where {@link process} might not be defined (e.g. the browser).
 */
function getEnv(variableName: string): string | undefined {
        if (typeof process !== 'undefined' && process.env && process.env[variableName]) {
                return process.env[variableName]
        }

        return undefined
}

/**
 * Base error type for every failure coming from the Send Mail package.
 */
export class SendMailError extends Error {
        constructor(message: string, options?: ErrorOptions) {
                super(message, options)
                this.name = 'SendMailError'
        }
}

/**
 * Error thrown when a Redis URL cannot be resolved from the constructor
 * arguments or the environment.
 */
export class MissingRedisUrlError extends SendMailError {
        constructor() {
                super(
                        'Send Mail Service: Redis URL not provided and could not be found in environment variables (MAIL_REDIS_URL).'
                )
                this.name = 'MissingRedisUrlError'
        }
}

/**
 * Error thrown when a job cannot be added to the BullMQ queue.
 */
export class QueueAddError extends SendMailError {
        constructor(queueName: string, options?: ErrorOptions) {
                super(`Send Mail Service: Failed to enqueue job for queue "${queueName}"`, options)
                this.name = 'QueueAddError'
        }
}

/**
 * Error thrown when the Redis connection cannot be closed gracefully.
 */
export class RedisCloseError extends SendMailError {
        constructor(options?: ErrorOptions) {
                super('Send Mail Service: Failed to close Redis connection', options)
                this.name = 'RedisCloseError'
        }
}

/**
 * Service responsible for sending events to the mail queue.
 */
export class SendMail {
        private readonly connection: Redis
        private readonly queueName: string
        private readonly queue: Queue<SendMailEvent>

        /**
         * Constructs a Send Mail instance.
         *
         * @param queueName The name of the BullMQ queue.
         * @param redisUrl Optional. The Redis connection URL. If not provided, it attempts to use
         *                 `env.MAIL_REDIS_URL` (for Cloudflare Workers) or `process.env.MAIL_REDIS_URL` (for Node.js).
         * @param redisConnectionOptions Optional. Additional options for the ioredis connection.
         */
        constructor(queueName: string, redisUrl?: string, redisConnectionOptions?: RedisOptions) {
                this.queueName = queueName
                const effectiveRedisUrl = redisUrl || getEnv('MAIL_REDIS_URL')

                if (!effectiveRedisUrl) {
                        throw new MissingRedisUrlError()
                }

                const defaultOptions: RedisOptions = { maxRetriesPerRequest: null }
                this.connection = new Redis(effectiveRedisUrl, {
                        ...defaultOptions,
                        ...redisConnectionOptions,
                })

                this.queue = new Queue<SendMailEvent>(this.queueName, {
                        connection: this.connection,
                        telemetry: new BullMQOtel(this.queueName, '0.1.0'),
                })

                this.connection.on('error', (err) => {
                        // eslint-disable-next-line no-console -- Library-level logging for unexpected Redis errors.
                        console.error(`[SendMailPackage] Redis connection error for queue ${this.queueName}:`, err)
                })
        }

        /**
         * Send an email event to the queue.
         *
         * @param eventDetails Full set of details describing the event to be handled by the mail worker.
         */
        async send(eventDetails: SendMailEvent): Promise<void> {
                try {
                        await this.queue.add(this.queueName, eventDetails, {
                                removeOnComplete: true,
                                removeOnFail: true,
                        })
                } catch (error) {
                        throw new QueueAddError(this.queueName, { cause: error })
                }
        }

        /**
         * Closes the Redis connection if it has completed the startup handshake.
         * Call this when the application using the Send Mail service is shutting down.
         */
        async closeConnection(): Promise<void> {
                if (this.connection.status !== 'ready') {
                        return
                }

                try {
                        await this.connection.quit()
                } catch (error) {
                        throw new RedisCloseError({ cause: error })
                }
        }
}
