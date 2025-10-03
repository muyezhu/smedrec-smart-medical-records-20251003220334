/**
 * OpenTelemetry instrumentation configuration for the send-mail producer service.
 * 
 * This module sets up distributed tracing and metrics collection for monitoring
 * the email queue producer's performance and behavior. The telemetry data is
 * exported to an OTLP (OpenTelemetry Protocol) collector.
 * 
 * @module producer.inst.otlp
 */

import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-proto'
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-proto'
import { PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics'
import { NodeSDK } from '@opentelemetry/sdk-node'

/**
 * Get OpenTelemetry configuration from environment variables.
 * This allows for flexible deployment configurations.
 */
const getOtelConfig = () => {
	const baseUrl = process.env.OTEL_EXPORTER_OTLP_ENDPOINT || 'http://localhost:4318'
	const serviceName = process.env.OTEL_SERVICE_NAME || 'send-mail-producer'
	const environment = process.env.NODE_ENV || 'development'
	
	return {
		serviceName,
		environment,
		tracesUrl: `${baseUrl}/v1/traces`,
		metricsUrl: `${baseUrl}/v1/metrics`,
	}
}

const config = getOtelConfig()

/**
 * Initialize the OpenTelemetry SDK with trace and metric exporters.
 * 
 * Features:
 * - Distributed tracing: Track email queue operations across services
 * - Metrics collection: Monitor queue depth, processing times, and error rates
 * - Automatic instrumentation: Captures HTTP, gRPC, and database calls
 */
const sdk = new NodeSDK({
	// Service identification for telemetry data
	serviceName: config.serviceName,
	
	// Resource attributes for better observability
	resource: {
		attributes: {
			'service.name': config.serviceName,
			'service.version': process.env.npm_package_version || '0.1.0',
			'deployment.environment': config.environment,
		},
	},
	
	// Trace exporter configuration
	traceExporter: new OTLPTraceExporter({
		url: config.tracesUrl,
		headers: {
			// Add authentication headers if needed
			...(process.env.OTEL_EXPORTER_OTLP_HEADERS ? 
				JSON.parse(process.env.OTEL_EXPORTER_OTLP_HEADERS) : {}),
		},
	}),
	
	// Metric reader configuration with periodic export
	metricReader: new PeriodicExportingMetricReader({
		exporter: new OTLPMetricExporter({
			url: config.metricsUrl,
			headers: {
				// Add authentication headers if needed
				...(process.env.OTEL_EXPORTER_OTLP_HEADERS ? 
					JSON.parse(process.env.OTEL_EXPORTER_OTLP_HEADERS) : {}),
			},
		}),
		// Export metrics every 60 seconds
		exportIntervalMillis: 60000,
	}),
})

/**
 * Start the OpenTelemetry SDK.
 * This should be called before any other imports to ensure proper instrumentation.
 */
try {
	sdk.start()
	console.log(`[OpenTelemetry] Instrumentation started for ${config.serviceName}`)
	console.log(`[OpenTelemetry] Sending traces to: ${config.tracesUrl}`)
	console.log(`[OpenTelemetry] Sending metrics to: ${config.metricsUrl}`)
} catch (error) {
	console.error('[OpenTelemetry] Failed to start instrumentation:', error)
	// Don't throw - allow the service to run without telemetry
}

/**
 * Graceful shutdown handler for OpenTelemetry.
 * Ensures all telemetry data is flushed before the process exits.
 */
process.on('SIGTERM', () => {
	sdk
		.shutdown()
		.then(() => console.log('[OpenTelemetry] Telemetry terminated'))
		.catch((error) => console.error('[OpenTelemetry] Error terminating telemetry:', error))
})

// Export the SDK instance for testing purposes
export { sdk }
