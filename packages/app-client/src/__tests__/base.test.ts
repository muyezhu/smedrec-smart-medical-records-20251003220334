import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BaseResource } from '../base.js'
import type { ClientOptions } from '../types.js'

const BASE_OPTIONS: ClientOptions = {
        baseUrl: 'https://example.com/api/',
}

describe('BaseResource', () => {
        const originalFetch = globalThis.fetch

        beforeEach(() => {
                vi.useFakeTimers()
                globalThis.fetch = vi.fn()
        })

        afterEach(() => {
                vi.clearAllMocks()
                vi.useRealTimers()
                globalThis.fetch = originalFetch
        })

        it('throws when constructed with an insecure non-local URL', () => {
                expect(() => new BaseResource({ baseUrl: 'http://evil.example.com' })).toThrow(
                        /Insecure protocol detected/
                )
        })

        it('performs JSON requests and merges headers', async () => {
                const resource = new BaseResource({
                        ...BASE_OPTIONS,
                        headers: {
                                'X-Client': 'app',
                        },
                })

                const json = vi.fn().mockResolvedValue({ ok: true })
                ;(globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
                        ok: true,
                        status: 200,
                        json,
                })

                const response = await resource.request('/auth/ok', {
                        method: 'POST',
                        headers: {
                                'X-Request': '123',
                        },
                        body: { hello: 'world' },
                })

                expect(globalThis.fetch).toHaveBeenCalledWith('https://example.com/auth/ok', expect.any(Object))
                const [, fetchOptions] = (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0]

                expect(fetchOptions.headers).toMatchObject({
                        Accept: 'application/json',
                        'Content-Type': 'application/json',
                        'X-Client': 'app',
                        'X-Request': '123',
                })
                expect(fetchOptions.body).toEqual(JSON.stringify({ hello: 'world' }))
                expect(response).toEqual({ ok: true })
                expect(json).toHaveBeenCalledTimes(1)
        })

        it('removes JSON content-type for FormData bodies', async () => {
                const resource = new BaseResource(BASE_OPTIONS)
                const formData = new FormData()
                formData.set('key', 'value')

                ;(globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
                        ok: true,
                        status: 200,
                        json: vi.fn().mockResolvedValue({ done: true }),
                })

                await resource.request('/upload', { method: 'POST', body: formData })

                const [, fetchOptions] = (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0]
                expect(fetchOptions.headers['Content-Type']).toBeUndefined()
                expect(fetchOptions.body).toBe(formData)
        })

        it('supports streaming responses without parsing JSON', async () => {
                const resource = new BaseResource(BASE_OPTIONS)
                const streamResponse = {
                        ok: true,
                        status: 200,
                        json: vi.fn(),
                }

                ;(globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(streamResponse)

                const response = await resource.request<typeof streamResponse>('/stream', { stream: true })

                expect(response).toBe(streamResponse)
                expect(streamResponse.json).not.toHaveBeenCalled()
        })

        it('retries failed requests with exponential backoff', async () => {
                const resource = new BaseResource({ ...BASE_OPTIONS, retries: 2, backoffMs: 10, maxBackoffMs: 20 })

                ;(globalThis.fetch as unknown as ReturnType<typeof vi.fn>)
                        .mockResolvedValueOnce({
                                ok: false,
                                status: 500,
                                text: vi.fn().mockResolvedValue('server exploded'),
                        })
                        .mockResolvedValueOnce({
                                ok: false,
                                status: 502,
                                text: vi.fn().mockResolvedValue('{"message":"bad gateway"}'),
                        })
                        .mockResolvedValueOnce({
                                ok: true,
                                status: 200,
                                json: vi.fn().mockResolvedValue({ repaired: true }),
                        })

                const promise = resource.request('/unstable')
                const expectation = expect(promise).resolves.toEqual({ repaired: true })

                await vi.runAllTimersAsync()

                await expectation
                expect(globalThis.fetch).toHaveBeenCalledTimes(3)
        })

        it('throws the last error when all retries fail', async () => {
                const resource = new BaseResource({ ...BASE_OPTIONS, retries: 1, backoffMs: 5 })

                ;(globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
                        ok: false,
                        status: 401,
                        text: vi.fn().mockResolvedValue('Unauthorized'),
                })

                const promise = resource.request('/auth/secure')
                const expectation = expect(promise).rejects.toThrow('HTTP error! status: 401 - Unauthorized')

                await vi.runAllTimersAsync()

                await expectation
                expect(globalThis.fetch).toHaveBeenCalledTimes(2)
        })

        it('prevents cross-origin path overrides', async () => {
                const resource = new BaseResource({ ...BASE_OPTIONS, retries: 0 })

                await expect(resource.request('https://attacker.example/path')).rejects.toThrow(
                        /Cross-origin request blocked/
                )
                expect(globalThis.fetch).not.toHaveBeenCalled()
        })
})
