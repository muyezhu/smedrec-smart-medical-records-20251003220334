import { vi } from 'vitest'

export const mockQueueInstance = {
	add: vi.fn(),
	close: vi.fn(),
}

vi.mock('ioredis', () => {
	const Redis = vi.fn(() => ({
		on: vi.fn(),
		quit: vi.fn(),
		status: 'ready',
	}))
	return { Redis }
})

vi.mock('bullmq', () => ({
	Queue: vi.fn().mockImplementation(() => mockQueueInstance),
}))

vi.mock('bullmq-otel', () => ({
	BullMQOtel: vi.fn().mockImplementation(() => ({})),
}))

// We need to export something to make it a module
export {}