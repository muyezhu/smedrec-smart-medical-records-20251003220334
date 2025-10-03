import { defineProject } from 'vitest/config'

export default defineProject({
	test: {
		globals: true,
		environment: 'node',
		setupFiles: ['tests/setup.ts'],
		include: ['tests/**/*.test.ts'],
		coverage: {
			reporter: ['text', 'json', 'html'],
		},
	},
})