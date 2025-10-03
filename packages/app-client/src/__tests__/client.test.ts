import { describe, it, expect, vi, beforeEach } from 'vitest'
import { AppClient } from '../client'

// Mock the BaseResource's request method
vi.mock('../base', () => {
  const mockRequest = vi.fn()
  return {
    BaseResource: class MockBaseResource {
      options: any
      constructor(options: any) {
        this.options = options
      }
      request = mockRequest
    },
  }
})

describe('AppClient', () => {
  let client: AppClient
  let mockRequest: any

  beforeEach(() => {
    vi.clearAllMocks()
    client = new AppClient({
      baseUrl: 'https://api.example.com',
    })
    // Get the mocked request method
    mockRequest = (client as any).request
  })

  describe('constructor', () => {
    it('should initialize with provided options', () => {
      const customClient = new AppClient({
        baseUrl: 'https://custom.api.com',
        retries: 5,
        headers: {
          'X-API-Key': 'test-key',
        },
      })

      expect(customClient.options).toEqual({
        baseUrl: 'https://custom.api.com',
        retries: 5,
        headers: {
          'X-API-Key': 'test-key',
        },
      })
    })
  })

  describe('ok method', () => {
    it('should call the /auth/ok endpoint', async () => {
      const mockResponse = { ok: true }
      mockRequest.mockResolvedValue(mockResponse)

      const result = await client.ok()

      expect(mockRequest).toHaveBeenCalledWith('/auth/ok')
      expect(result).toEqual(mockResponse)
    })

    it('should handle false ok response', async () => {
      const mockResponse = { ok: false }
      mockRequest.mockResolvedValue(mockResponse)

      const result = await client.ok()

      expect(result).toEqual(mockResponse)
    })
  })

  describe('version method', () => {
    it('should call the /version endpoint', async () => {
      const mockResponse = { version: '1.0.0' }
      mockRequest.mockResolvedValue(mockResponse)

      const result = await client.version()

      expect(mockRequest).toHaveBeenCalledWith('/version')
      expect(result).toEqual(mockResponse)
    })
  })

  describe('encrypt method', () => {
    it('should call the /encrypt endpoint with POST method', async () => {
      const plaintext = 'sensitive data'
      const mockResponse = { ciphertext: 'encrypted_data_xyz' }
      mockRequest.mockResolvedValue(mockResponse)

      const result = await client.encrypt(plaintext)

      expect(mockRequest).toHaveBeenCalledWith('/encrypt', {
        method: 'POST',
        body: { plaintext },
      })
      expect(result).toEqual(mockResponse)
    })

    it('should handle empty plaintext', async () => {
      const mockResponse = { ciphertext: '' }
      mockRequest.mockResolvedValue(mockResponse)

      const result = await client.encrypt('')

      expect(mockRequest).toHaveBeenCalledWith('/encrypt', {
        method: 'POST',
        body: { plaintext: '' },
      })
      expect(result).toEqual(mockResponse)
    })

    it('should handle special characters in plaintext', async () => {
      const plaintext = 'data with special chars: !@#$%^&*(){}[]|\\:";\'<>?,./`~'
      const mockResponse = { ciphertext: 'encrypted_special_chars' }
      mockRequest.mockResolvedValue(mockResponse)

      const result = await client.encrypt(plaintext)

      expect(mockRequest).toHaveBeenCalledWith('/encrypt', {
        method: 'POST',
        body: { plaintext },
      })
      expect(result).toEqual(mockResponse)
    })

    it('should handle very long plaintext', async () => {
      const plaintext = 'a'.repeat(10000)
      const mockResponse = { ciphertext: 'encrypted_long_data' }
      mockRequest.mockResolvedValue(mockResponse)

      const result = await client.encrypt(plaintext)

      expect(mockRequest).toHaveBeenCalledWith('/encrypt', {
        method: 'POST',
        body: { plaintext },
      })
      expect(result).toEqual(mockResponse)
    })
  })

  describe('decrypt method', () => {
    it('should call the /decrypt endpoint with POST method', async () => {
      const ciphertext = 'encrypted_data_xyz'
      const mockResponse = { plaintext: 'sensitive data' }
      mockRequest.mockResolvedValue(mockResponse)

      const result = await client.decrypt(ciphertext)

      expect(mockRequest).toHaveBeenCalledWith('/decrypt', {
        method: 'POST',
        body: { ciphertext },
      })
      expect(result).toEqual(mockResponse)
    })

    it('should handle empty ciphertext', async () => {
      const mockResponse = { plaintext: '' }
      mockRequest.mockResolvedValue(mockResponse)

      const result = await client.decrypt('')

      expect(mockRequest).toHaveBeenCalledWith('/decrypt', {
        method: 'POST',
        body: { ciphertext: '' },
      })
      expect(result).toEqual(mockResponse)
    })

    it('should handle invalid ciphertext format', async () => {
      const ciphertext = 'invalid_format'
      mockRequest.mockRejectedValue(new Error('Invalid ciphertext format'))

      await expect(client.decrypt(ciphertext)).rejects.toThrow('Invalid ciphertext format')
    })
  })

  describe('error handling', () => {
    it('should propagate network errors', async () => {
      mockRequest.mockRejectedValue(new Error('Network error'))

      await expect(client.ok()).rejects.toThrow('Network error')
    })

    it('should propagate authentication errors', async () => {
      mockRequest.mockRejectedValue(new Error('HTTP error! status: 401'))

      await expect(client.version()).rejects.toThrow('HTTP error! status: 401')
    })

    it('should propagate rate limit errors', async () => {
      mockRequest.mockRejectedValue(new Error('HTTP error! status: 429'))

      await expect(client.encrypt('data')).rejects.toThrow('HTTP error! status: 429')
    })
  })

  describe('security considerations', () => {
    it('should not log sensitive data in plaintext', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      const plaintext = 'sensitive password'
      mockRequest.mockResolvedValue({ ciphertext: 'encrypted' })

      await client.encrypt(plaintext)

      // Ensure no console logs contain the plaintext
      expect(consoleSpy).not.toHaveBeenCalledWith(expect.stringContaining(plaintext))
      expect(consoleErrorSpy).not.toHaveBeenCalledWith(expect.stringContaining(plaintext))

      consoleSpy.mockRestore()
      consoleErrorSpy.mockRestore()
    })
  })
})