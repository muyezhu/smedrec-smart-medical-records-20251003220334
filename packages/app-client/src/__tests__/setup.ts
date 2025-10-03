import { beforeAll, afterAll, afterEach } from 'vitest'
import { setupServer } from 'msw/node'

// Setup MSW server for all tests
export const server = setupServer()

// Start server before all tests
beforeAll(() => server.listen({ onUnhandledRequest: 'warn' }))

// Reset handlers after each test
afterEach(() => server.resetHandlers())

// Clean up after all tests
afterAll(() => server.close())

// Polyfill FormData for Node.js environment if needed
if (typeof FormData === 'undefined') {
  global.FormData = class FormData {
    private data: Map<string, string> = new Map()

    append(key: string, value: string) {
      this.data.set(key, value)
    }

    get(key: string) {
      return this.data.get(key)
    }

    has(key: string) {
      return this.data.has(key)
    }

    delete(key: string) {
      this.data.delete(key)
    }

    forEach(callback: (value: string, key: string) => void) {
      this.data.forEach((value, key) => callback(value, key))
    }
  } as any
}