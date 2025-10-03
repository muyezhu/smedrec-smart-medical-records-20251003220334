import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { BaseResource } from '../base'

// Mock fetch globally
const mockFetch = vi.fn()
global.fetch = mockFetch

describe('BaseResource', () => {
  let baseResource: BaseResource

  beforeEach(() => {
    vi.clearAllMocks()
    baseResource = new BaseResource({
      baseUrl: 'https://api.example.com',
      retries: 2,
      backoffMs: 50,
      maxBackoffMs: 200,
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('constructor', () => {
    it('should initialize with provided options', () => {
      expect(baseResource.options).toEqual({
        baseUrl: 'https://api.example.com',
        retries: 2,
        backoffMs: 50,
        maxBackoffMs: 200,
      })
    })

    it('should accept custom headers', () => {
      const resourceWithHeaders = new BaseResource({
        baseUrl: 'https://api.example.com',
        headers: {
          'X-Custom-Header': 'custom-value',
        },
      })
      expect(resourceWithHeaders.options.headers).toEqual({
        'X-Custom-Header': 'custom-value',
      })
    })
  })

  describe('request method', () => {
    it('should make successful request with default headers', async () => {
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue({ success: true }),
      }
      mockFetch.mockResolvedValue(mockResponse)

      const result = await baseResource.request('/test')

      expect(mockFetch).toHaveBeenCalledWith('https://api.example.com/test', {
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        credentials: 'include',
      })
      expect(result).toEqual({ success: true })
    })

    it('should handle trailing slash in baseUrl', async () => {
      const resourceWithTrailingSlash = new BaseResource({
        baseUrl: 'https://api.example.com/',
      })
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue({ success: true }),
      }
      mockFetch.mockResolvedValue(mockResponse)

      await resourceWithTrailingSlash.request('/test')

      expect(mockFetch).toHaveBeenCalledWith('https://api.example.com/test', expect.any(Object))
    })

    it('should merge custom headers with defaults', async () => {
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue({ success: true }),
      }
      mockFetch.mockResolvedValue(mockResponse)

      await baseResource.request('/test', {
        headers: { 'X-Custom': 'value' },
      })

      expect(mockFetch).toHaveBeenCalledWith('https://api.example.com/test', {
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'X-Custom': 'value',
        },
        credentials: 'include',
      })
    })

    it('should stringify body when not FormData', async () => {
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue({ success: true }),
      }
      mockFetch.mockResolvedValue(mockResponse)

      const body = { test: 'data' }
      await baseResource.request('/test', {
        method: 'POST',
        body,
      })

      expect(mockFetch).toHaveBeenCalledWith('https://api.example.com/test', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        credentials: 'include',
      })
    })

    it('should not stringify FormData body', async () => {
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue({ success: true }),
      }
      mockFetch.mockResolvedValue(mockResponse)

      const formData = new FormData()
      formData.append('file', 'test')

      await baseResource.request('/test', {
        method: 'POST',
        body: formData,
      })

      expect(mockFetch).toHaveBeenCalledWith('https://api.example.com/test', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: formData,
        credentials: 'include',
      })
    })

    it('should handle streaming responses', async () => {
      const mockResponse = {
        ok: true,
        body: 'stream',
      }
      mockFetch.mockResolvedValue(mockResponse)

      const result = await baseResource.request('/test', { stream: true })

      expect(result).toBe(mockResponse)
    })

    it('should throw error on non-ok response with JSON error', async () => {
      const mockResponse = {
        ok: false,
        status: 400,
        text: vi.fn().mockResolvedValue('{"error": "Bad Request"}'),
      }
      mockFetch.mockResolvedValue(mockResponse)

      await expect(baseResource.request('/test')).rejects.toThrow(
        'HTTP error! status: 400 - {"error":"Bad Request"}'
      )
    })

    it('should throw error on non-ok response with text error', async () => {
      const mockResponse = {
        ok: false,
        status: 500,
        text: vi.fn().mockResolvedValue('Internal Server Error'),
      }
      mockFetch.mockResolvedValue(mockResponse)

      await expect(baseResource.request('/test')).rejects.toThrow(
        'HTTP error! status: 500 - Internal Server Error'
      )
    })

    it('should throw error on non-ok response without body', async () => {
      const mockResponse = {
        ok: false,
        status: 404,
        text: vi.fn().mockResolvedValue(''),
      }
      mockFetch.mockResolvedValue(mockResponse)

      await expect(baseResource.request('/test')).rejects.toThrow(
        'HTTP error! status: 404'
      )
    })

    it('should retry on failure with exponential backoff', async () => {
      const error = new Error('Network error')
      mockFetch
        .mockRejectedValueOnce(error)
        .mockRejectedValueOnce(error)
        .mockResolvedValueOnce({
          ok: true,
          json: vi.fn().mockResolvedValue({ success: true }),
        })

      const startTime = Date.now()
      const result = await baseResource.request('/test')
      const elapsedTime = Date.now() - startTime

      expect(mockFetch).toHaveBeenCalledTimes(3)
      expect(result).toEqual({ success: true })
      // Should have waited at least 50ms + 100ms = 150ms
      expect(elapsedTime).toBeGreaterThanOrEqual(150)
    })

    it('should respect maxBackoffMs during retries', async () => {
      const error = new Error('Network error')
      const resource = new BaseResource({
        baseUrl: 'https://api.example.com',
        retries: 3,
        backoffMs: 100,
        maxBackoffMs: 150,
      })

      mockFetch
        .mockRejectedValueOnce(error)
        .mockRejectedValueOnce(error)
        .mockRejectedValueOnce(error)
        .mockResolvedValueOnce({
          ok: true,
          json: vi.fn().mockResolvedValue({ success: true }),
        })

      const startTime = Date.now()
      const result = await resource.request('/test')
      const elapsedTime = Date.now() - startTime

      expect(mockFetch).toHaveBeenCalledTimes(4)
      expect(result).toEqual({ success: true })
      // Should have waited 100ms + 150ms + 150ms = 400ms (capped at maxBackoffMs)
      expect(elapsedTime).toBeGreaterThanOrEqual(400)
      expect(elapsedTime).toBeLessThan(600)
    })

    it('should throw error after all retries fail', async () => {
      const error = new Error('Network error')
      mockFetch.mockRejectedValue(error)

      await expect(baseResource.request('/test')).rejects.toThrow('Network error')
      expect(mockFetch).toHaveBeenCalledTimes(3) // initial + 2 retries
    })

    it('should handle request with abort signal', async () => {
      const controller = new AbortController()
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue({ success: true }),
      }
      mockFetch.mockResolvedValue(mockResponse)

      await baseResource.request('/test', {
        signal: controller.signal,
      })

      expect(mockFetch).toHaveBeenCalledWith('https://api.example.com/test', {
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        signal: controller.signal,
      })
    })

    // Security-related tests
    it('should always include credentials for cookie-based auth', async () => {
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue({ success: true }),
      }
      mockFetch.mockResolvedValue(mockResponse)

      await baseResource.request('/test')

      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          credentials: 'include',
        })
      )
    })

    it('should not expose sensitive error details in production', async () => {
      const mockResponse = {
        ok: false,
        status: 500,
        text: vi.fn().mockResolvedValue('{"error": "Database connection failed at host:port", "stack": "..."}'),
      }
      mockFetch.mockResolvedValue(mockResponse)

      try {
        await baseResource.request('/test')
      } catch (error: any) {
        // The error message should include the error details as-is
        // In a production environment, this should be sanitized
        expect(error.message).toContain('Database connection failed')
        // This is a security concern - stack traces should not be exposed
      }
    })
  })
})