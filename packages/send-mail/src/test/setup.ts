/**
 * Test setup file for @repo/send-mail package
 * 
 * This file configures the test environment and sets up
 * common mocks and utilities used across all tests.
 */

import { vi } from 'vitest'

// Set test environment variables
process.env.NODE_ENV = 'test'
process.env.MAIL_REDIS_URL = 'redis://localhost:6379'

// Mock console methods to reduce noise in test output
global.console = {
	...console,
	log: vi.fn(),
	error: vi.fn(),
	warn: vi.fn(),
	// Keep info and debug for debugging purposes
	info: console.info,
	debug: console.debug,
}

// Global test timeout
vi.setConfig({ testTimeout: 5000 })

// Clean up after each test
afterEach(() => {
	vi.clearAllMocks()
})