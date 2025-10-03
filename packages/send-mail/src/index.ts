/**
 * @module @repo/send-mail
 * 
 * A robust email queuing service built on BullMQ and Redis.
 * This package provides reliable, distributed email sending capabilities
 * with automatic retries, telemetry, and graceful error handling.
 * 
 * @example
 * ```typescript
 * import { SendMail } from '@repo/send-mail';
 * 
 * const mailService = new SendMail('email-queue');
 * await mailService.send({
 *   principalId: 'user-123',
 *   organizationId: 'org-456',
 *   action: 'welcome',
 *   emailDetails: {
 *     to: 'user@example.com',
 *     subject: 'Welcome!',
 *     html: '<h1>Welcome</h1>'
 *   }
 * });
 * ```
 */

// Export the main SendMail class for email queue operations
export * from './mail.js'

// Export type definitions for TypeScript consumers
export * from './types.js'
