import type { MailerSendOptions } from '@repo/mailer'

/**
 * Represents an email event to be sent through the mail queue.
 * This interface defines the structure of events that are processed by the SendMail service.
 * 
 * @interface SendMailEvent
 * @property {string} principalId - Unique identifier of the principal (user) initiating the email send action
 * @property {string} organizationId - Unique identifier of the organization associated with the email
 * @property {string} action - Type of action that triggered the email (e.g., 'registration', 'password-reset', 'notification')
 * @property {MailerSendOptions} emailDetails - Complete email configuration including recipients, subject, content, and attachments
 */
export interface SendMailEvent {
	/** Unique identifier of the principal (user) initiating the email send action */
	principalId: string
	
	/** Unique identifier of the organization associated with the email */
	organizationId: string
	
	/** Type of action that triggered the email (e.g., 'registration', 'password-reset', 'notification') */
	action: string
	
	/** Complete email configuration including recipients, subject, content, and attachments */
	emailDetails: MailerSendOptions
}
