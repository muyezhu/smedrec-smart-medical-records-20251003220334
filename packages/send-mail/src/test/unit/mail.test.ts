import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { SendMailEvent } from '../../types.js'

const redisInstances: Array<{
        status: string
        quit: ReturnType<typeof vi.fn>
        on: ReturnType<typeof vi.fn>
}> = []

const queueAddMock = vi.fn()
const redisQuitMockFactory = () => vi.fn().mockResolvedValue(undefined)
const redisOnMockFactory = () => vi.fn()

vi.mock('bullmq', () => ({
        Queue: vi
                .fn()
                .mockImplementation(function (this: any, name: string, options: any) {
                        this.name = name
                        this.options = options
                        this.add = queueAddMock
                }),
}))

vi.mock('bullmq-otel', () => ({
        BullMQOtel: vi.fn(),
}))

vi.mock('ioredis', () => {
        return {
                Redis: vi.fn().mockImplementation(() => {
                        const instance = {
                                status: 'ready',
                                quit: redisQuitMockFactory(),
                                on: redisOnMockFactory(),
                        }
                        redisInstances.push(instance)
                        return instance
                }),
        }
})

// Import after mocks so the mocked implementations are used.
import { BullMQOtel } from 'bullmq-otel'
import { Queue } from 'bullmq'
import { Redis } from 'ioredis'
import { MissingRedisUrlError, QueueAddError, RedisCloseError, SendMail } from '../../mail.js'

describe('SendMail', () => {
        const queueName = 'mail-queue'
        const event: SendMailEvent = {
                action: 'test-action',
                emailDetails: { from: 'test@example.com', to: 'user@example.com', subject: 'Subject', html: '<p>Hi</p>' },
                organizationId: 'org-1',
                principalId: 'user-1',
        }

        beforeEach(() => {
                        redisInstances.length = 0
                        queueAddMock.mockReset()
                        vi.mocked(Redis).mockClear()
                        vi.mocked(Queue).mockClear()
                        vi.mocked(BullMQOtel).mockClear()
                        delete process.env.MAIL_REDIS_URL
        })

        it('constructs a Redis connection and queue with the provided URL', () => {
                const customOptions = { tls: true }
                const url = 'redis://localhost:6379'

                // Act
                const mailer = new SendMail(queueName, url, customOptions)

                expect(mailer).toBeInstanceOf(SendMail)
                expect(Redis).toHaveBeenCalledWith(url, expect.objectContaining({
                        maxRetriesPerRequest: null,
                        tls: true,
                }))
                expect(Queue).toHaveBeenCalledWith(queueName, expect.objectContaining({
                        connection: redisInstances.at(-1),
                }))
                expect(BullMQOtel).toHaveBeenCalledWith(queueName, '0.1.0')
        })

        it('reads the Redis URL from the environment when not provided', () => {
                process.env.MAIL_REDIS_URL = 'redis://env-url'

                const mailer = new SendMail(queueName)

                expect(mailer).toBeInstanceOf(SendMail)
                expect(Redis).toHaveBeenCalledWith('redis://env-url', expect.any(Object))
        })

        it('throws a MissingRedisUrlError when no URL is available', () => {
                expect(() => new SendMail(queueName)).toThrow(MissingRedisUrlError)
        })

        it('adds events to the queue', async () => {
                queueAddMock.mockResolvedValueOnce(undefined)
                const mailer = new SendMail(queueName, 'redis://localhost')

                await mailer.send(event)

                expect(queueAddMock).toHaveBeenCalledWith(queueName, event, {
                        removeOnComplete: true,
                        removeOnFail: true,
                })
        })

        it('wraps queue errors in QueueAddError', async () => {
                const underlyingError = new Error('boom')
                queueAddMock.mockRejectedValue(underlyingError)
                const mailer = new SendMail(queueName, 'redis://localhost')

                await expect(async () => {
                        await mailer.send(event)
                }).rejects.toBeInstanceOf(QueueAddError)

                const error = (await mailer.send(event).catch((err) => err)) as QueueAddError
                expect(error).toBeInstanceOf(QueueAddError)
                expect(error.cause).toBe(underlyingError)
        })

        it('skips closing the Redis connection when it is not ready', async () => {
                const mailer = new SendMail(queueName, 'redis://localhost')
                const instance = redisInstances.at(-1)
                instance!.status = 'end'

                await mailer.closeConnection()

                expect(instance!.quit).not.toHaveBeenCalled()
        })

        it('closes the Redis connection when ready', async () => {
                const mailer = new SendMail(queueName, 'redis://localhost')
                const instance = redisInstances.at(-1)

                await mailer.closeConnection()

                expect(instance!.quit).toHaveBeenCalled()
        })

        it('wraps connection close errors', async () => {
                const mailer = new SendMail(queueName, 'redis://localhost')
                const instance = redisInstances.at(-1)
                const failure = new Error('cannot quit')
                instance!.quit.mockRejectedValue(failure)

                await expect(async () => {
                        await mailer.closeConnection()
                }).rejects.toBeInstanceOf(RedisCloseError)

                const error = (await mailer.closeConnection().catch((err) => err)) as RedisCloseError
                expect(error).toBeInstanceOf(RedisCloseError)
                expect(error.cause).toBe(failure)
        })
})
