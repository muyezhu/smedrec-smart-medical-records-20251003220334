import { AppClient } from '../src'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mockFetch = global.fetch as jest.Mock

describe('AppClient', () => {
	let client: AppClient

	beforeEach(() => {
		client = new AppClient({
			baseUrl: 'http://localhost:8080',
			csrfToken: 'test-csrf-token',
		})
	})

	afterEach(() => {
		vi.resetAllMocks()
	})

	it('should make a successful "ok" request', async () => {
		mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({ ok: true })))

		const response = await client.ok()

		expect(response).toEqual({ ok: true })
		expect(mockFetch).toHaveBeenCalledWith('http://localhost:8080/auth/ok', {
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
			},
			credentials: 'include',
		})
	})

	it('should make a successful "version" request', async () => {
		mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({ version: '1.0.0' })))

		const response = await client.version()

		expect(response).toEqual({ version: '1.0.0' })
		expect(mockFetch).toHaveBeenCalledWith('http://localhost:8080/version', {
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
			},
			credentials: 'include',
		})
	})

	it('should make a successful "encrypt" request with CSRF token', async () => {
		mockFetch.mockResolvedValueOnce(
			new Response(JSON.stringify({ ciphertext: 'encrypted-text' })),
		)

		const response = await client.encrypt('my-secret')

		expect(response).toEqual({ ciphertext: 'encrypted-text' })
		expect(mockFetch).toHaveBeenCalledWith('http://localhost:8080/encrypt', {
			method: 'POST',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
				'X-CSRF-Token': 'test-csrf-token',
			},
			body: JSON.stringify({ plaintext: 'my-secret' }),
			credentials: 'include',
		})
	})

	it('should make a successful "decrypt" request with CSRF token', async () => {
		mockFetch.mockResolvedValueOnce(
			new Response(JSON.stringify({ plaintext: 'decrypted-text' })),
		)

		const response = await client.decrypt('my-ciphertext')

		expect(response).toEqual({ plaintext: 'decrypted-text' })
		expect(mockFetch).toHaveBeenCalledWith('http://localhost:8080/decrypt', {
			method: 'POST',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
				'X-CSRF-Token': 'test-csrf-token',
			},
			body: JSON.stringify({ ciphertext: 'my-ciphertext' }),
			credentials: 'include',
		})
	})

	it('should retry a failed request', async () => {
		mockFetch
			.mockRejectedValueOnce(new Error('Network error'))
			.mockResolvedValueOnce(new Response(JSON.stringify({ ok: true })))

		const response = await client.ok()

		expect(response).toEqual({ ok: true })
		expect(mockFetch).toHaveBeenCalledTimes(2)
	})

	it('should throw an error after all retries have failed', async () => {
		mockFetch.mockRejectedValue(new Error('Network error'))

		await expect(client.ok()).rejects.toThrow('Network error')
		expect(mockFetch).toHaveBeenCalledTimes(4) // 1 initial + 3 retries
	})

	it('should handle non-JSON error responses', async () => {
		// Re-initialize client with no retries for this specific test
		const clientWithoutRetries = new AppClient({
			baseUrl: 'http://localhost:8080',
			retries: 0,
		})

		mockFetch.mockResolvedValueOnce(
			new Response('Internal Server Error', {
				status: 500,
			}),
		)

		// Temporarily set NODE_ENV to check error message content
		const originalNodeEnv = process.env.NODE_ENV
		process.env.NODE_ENV = 'development'

		await expect(clientWithoutRetries.ok()).rejects.toThrow(
			'HTTP error! status: 500 - Internal Server Error',
		)

		// Restore NODE_ENV
		process.env.NODE_ENV = originalNodeEnv

		expect(mockFetch).toHaveBeenCalledTimes(1)
	})
})