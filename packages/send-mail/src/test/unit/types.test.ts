import { describe, it, expectTypeOf } from 'vitest'
import type { SendMailEvent } from '../../types'
import type { MailerSendOptions } from '@repo/mailer'

/**
 * Type tests for @repo/send-mail types.
 * 
 * These tests verify that our TypeScript types are correctly defined
 * and maintain the expected structure.
 */

describe('SendMailEvent Type Definitions', () => {
	it('should have all required properties', () => {
		expectTypeOf<SendMailEvent>().toHaveProperty('principalId')
		expectTypeOf<SendMailEvent>().toHaveProperty('organizationId')
		expectTypeOf<SendMailEvent>().toHaveProperty('action')
		expectTypeOf<SendMailEvent>().toHaveProperty('emailDetails')
	})
	
	it('principalId should be a string', () => {
		type PrincipalIdType = SendMailEvent['principalId']
		expectTypeOf<PrincipalIdType>().toEqualTypeOf<string>()
	})
	
	it('organizationId should be a string', () => {
		type OrgIdType = SendMailEvent['organizationId']
		expectTypeOf<OrgIdType>().toEqualTypeOf<string>()
	})
	
	it('action should be a string', () => {
		type ActionType = SendMailEvent['action']
		expectTypeOf<ActionType>().toEqualTypeOf<string>()
	})
	
	it('emailDetails should be MailerSendOptions', () => {
		type EmailDetailsType = SendMailEvent['emailDetails']
		expectTypeOf<EmailDetailsType>().toEqualTypeOf<MailerSendOptions>()
	})
	
	it('should be assignable with valid data', () => {
		const validEvent: SendMailEvent = {
			principalId: 'user-123',
			organizationId: 'org-456',
			action: 'welcome',
			emailDetails: {
				from: 'noreply@example.com',
				to: 'user@example.com',
				subject: 'Welcome',
				html: '<h1>Welcome</h1>',
			},
		}
		
		expectTypeOf(validEvent).toMatchTypeOf<SendMailEvent>()
	})
	
	it('should be assignable with optional email text field', () => {
		const eventWithText: SendMailEvent = {
			principalId: 'user-123',
			organizationId: 'org-456',
			action: 'notification',
			emailDetails: {
				from: 'noreply@example.com',
				to: 'user@example.com',
				subject: 'Notification',
				html: '<p>HTML content</p>',
				text: 'Plain text content',
			},
		}
		
		expectTypeOf(eventWithText).toMatchTypeOf<SendMailEvent>()
	})
	
	it('should support array of recipients in emailDetails', () => {
		const eventWithMultipleRecipients: SendMailEvent = {
			principalId: 'user-123',
			organizationId: 'org-456',
			action: 'broadcast',
			emailDetails: {
				from: 'noreply@example.com',
				to: ['user1@example.com', 'user2@example.com', 'user3@example.com'],
				subject: 'Broadcast Message',
				html: '<p>Message to multiple recipients</p>',
			},
		}
		
		expectTypeOf(eventWithMultipleRecipients).toMatchTypeOf<SendMailEvent>()
	})
	
	it('should not allow missing required fields', () => {
		// @ts-expect-error - Missing required field 'principalId'
		const missingPrincipalId: SendMailEvent = {
			organizationId: 'org-456',
			action: 'test',
			emailDetails: {
				from: 'noreply@example.com',
				to: 'user@example.com',
				subject: 'Test',
				html: '<p>Test</p>',
			},
		}
		
		// @ts-expect-error - Missing required field 'emailDetails'
		const missingEmailDetails: SendMailEvent = {
			principalId: 'user-123',
			organizationId: 'org-456',
			action: 'test',
		}
		
		// TypeScript should catch these errors at compile time
		// The variables are defined to satisfy the linter
		void missingPrincipalId
		void missingEmailDetails
	})
	
	it('should not allow incorrect types', () => {
		// @ts-expect-error - principalId should be string, not number
		const wrongPrincipalIdType: SendMailEvent = {
			principalId: 123,
			organizationId: 'org-456',
			action: 'test',
			emailDetails: {
				from: 'noreply@example.com',
				to: 'user@example.com',
				subject: 'Test',
				html: '<p>Test</p>',
			},
		}
		
		// @ts-expect-error - emailDetails.to should be string or string[], not number
		const wrongEmailToType: SendMailEvent = {
			principalId: 'user-123',
			organizationId: 'org-456',
			action: 'test',
			emailDetails: {
				from: 'noreply@example.com',
				to: 123,
				subject: 'Test',
				html: '<p>Test</p>',
			},
		}
		
		// Variables defined to satisfy linter
		void wrongPrincipalIdType
		void wrongEmailToType
	})
})