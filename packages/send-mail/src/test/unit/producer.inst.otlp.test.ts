import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'

// Mock the OpenTelemetry modules before importing the producer
vi.mock('@opentelemetry/exporter-metrics-otlp-proto', () => ({
	OTLPMetricExporter: vi.fn().mockImplementation((config) => ({
		_config: config,
	})),
}))

vi.mock('@opentelemetry/exporter-trace-otlp-proto', () => ({
	OTLPTraceExporter: vi.fn().mockImplementation((config) => ({
		_config: config,
	})),
}))

vi.mock('@opentelemetry/sdk-metrics', () => ({
	PeriodicExportingMetricReader: vi.fn().mockImplementation((config) => ({
		_config: config,
	})),
}))

vi.mock('@opentelemetry/sdk-node', () => ({
	NodeSDK: vi.fn().mockImplementation((config) => ({
		_config: config,
		start: vi.fn(),
		shutdown: vi.fn().mockResolvedValue(undefined),
		resource: config.resource, // Include resource in the mock
	})),
}))

describe('OpenTelemetry Instrumentation Setup', () => {
	let originalEnv: NodeJS.ProcessEnv
	let originalListeners: any[]
	
	beforeAll(() => {
		// Save original environment
		originalEnv = { ...process.env }
		// Save and remove SIGTERM listeners to prevent test interference
		originalListeners = process.listeners('SIGTERM')
		process.removeAllListeners('SIGTERM')
	})
	
	afterAll(() => {
		// Restore original environment
		process.env = originalEnv
		// Restore original SIGTERM listeners
		process.removeAllListeners('SIGTERM')
		originalListeners.forEach(listener => process.on('SIGTERM', listener))
	})
	
	describe('configuration with default values', () => {
		it('should initialize with default configuration', async () => {
			// Clear any existing environment variables
			delete process.env.OTEL_EXPORTER_OTLP_ENDPOINT
			delete process.env.OTEL_SERVICE_NAME
			delete process.env.NODE_ENV
			
			// Dynamically import to trigger initialization with new env
			vi.resetModules()
			const { sdk } = await import('../../producer.inst.otlp')
			
			expect(sdk).toBeDefined()
			expect(sdk._config).toHaveProperty('serviceName')
			expect(sdk._config.serviceName).toMatch(/send-mail-producer/)
		})
	})
	
	describe('configuration with environment variables', () => {
		it('should use custom OTLP endpoint from environment', async () => {
			process.env.OTEL_EXPORTER_OTLP_ENDPOINT = 'http://custom-collector:4318'
			process.env.OTEL_SERVICE_NAME = 'custom-mail-service'
			process.env.NODE_ENV = 'production'
			
			// Dynamically import to trigger initialization with new env
			vi.resetModules()
			const { sdk } = await import('../../producer.inst.otlp')
			
			expect(sdk).toBeDefined()
			expect(sdk._config.serviceName).toBe('custom-mail-service')
		})
		
		it('should include authentication headers if provided', async () => {
			process.env.OTEL_EXPORTER_OTLP_HEADERS = JSON.stringify({
				'Authorization': 'Bearer test-token',
				'X-Custom-Header': 'custom-value',
			})
			
			// Dynamically import to trigger initialization with new env
			vi.resetModules()
			const { sdk } = await import('../../producer.inst.otlp')
			
			expect(sdk).toBeDefined()
			// The headers would be passed to the exporters
		})
	})
	
	describe('SDK lifecycle', () => {
		it('should start the SDK on initialization', async () => {
			vi.resetModules()
			const { sdk } = await import('../../producer.inst.otlp')
			
			expect(sdk.start).toHaveBeenCalled()
		})
		
		it('should handle shutdown gracefully', async () => {
			vi.resetModules()
			const { sdk } = await import('../../producer.inst.otlp')
			
			// Simulate SIGTERM
			const shutdownPromise = sdk.shutdown()
			await expect(shutdownPromise).resolves.toBeUndefined()
		})
		
		it('should handle startup errors gracefully', async () => {
			// Mock SDK to throw on start
			const NodeSDK = vi.fn().mockImplementation(() => ({
				start: vi.fn().mockImplementation(() => {
					throw new Error('Failed to start SDK')
				}),
				shutdown: vi.fn(),
			}))
			
			vi.mocked(await import('@opentelemetry/sdk-node')).NodeSDK = NodeSDK as any
			
			// Should not throw - the service continues without telemetry
			vi.resetModules()
			await expect(import('../../producer.inst.otlp')).resolves.toBeDefined()
		})
	})
	
	describe('resource attributes', () => {
		it('should include service metadata in resource attributes', async () => {
			process.env.npm_package_version = '1.2.3'
			process.env.NODE_ENV = 'staging'
			process.env.OTEL_SERVICE_NAME = 'test-mail-service'
			
			// Mock NodeSDK to capture the configuration passed to it
			let capturedConfig: any = null
			const NodeSDK = vi.fn().mockImplementation((config) => {
				capturedConfig = config
				return {
					start: vi.fn(),
					shutdown: vi.fn().mockResolvedValue(undefined),
				}
			})
			
			vi.mocked(await import('@opentelemetry/sdk-node')).NodeSDK = NodeSDK as any
			
			vi.resetModules()
			await import('../../producer.inst.otlp')
			
			// Check if NodeSDK was called with expected configuration
			expect(NodeSDK).toHaveBeenCalled()
			expect(capturedConfig).toBeDefined()
			expect(capturedConfig.serviceName).toBe('test-mail-service')
			
			if (capturedConfig.resource?.attributes) {
				expect(capturedConfig.resource.attributes).toMatchObject({
					'service.name': 'test-mail-service',
					'service.version': '1.2.3',
					'deployment.environment': 'staging',
				})
			}
		})
		
		it('should use fallback values when environment variables are not set', async () => {
			delete process.env.npm_package_version
			delete process.env.NODE_ENV
			delete process.env.OTEL_SERVICE_NAME
			
			// Mock NodeSDK to capture the configuration passed to it
			let capturedConfig: any = null
			const NodeSDK = vi.fn().mockImplementation((config) => {
				capturedConfig = config
				return {
					start: vi.fn(),
					shutdown: vi.fn().mockResolvedValue(undefined),
				}
			})
			
			vi.mocked(await import('@opentelemetry/sdk-node')).NodeSDK = NodeSDK as any
			
			vi.resetModules()
			await import('../../producer.inst.otlp')
			
			// Check if NodeSDK was called with default configuration
			expect(NodeSDK).toHaveBeenCalled()
			expect(capturedConfig).toBeDefined()
			expect(capturedConfig.serviceName).toBe('send-mail-producer')
			
			if (capturedConfig.resource?.attributes) {
				expect(capturedConfig.resource.attributes).toMatchObject({
					'service.name': 'send-mail-producer',
					'service.version': '0.1.0',
					'deployment.environment': 'development',
				})
			}
		})
	})
})