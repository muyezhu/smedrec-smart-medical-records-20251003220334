import type { MailerSendOptions } from '@repo/mailer'

/**
 * Metadata describing an event that should trigger an outbound email.
 */
export interface SendMailEvent {
        /** Identifier of the actor that originated the event. */
        principalId: string
        /** Identifier of the organization the actor belongs to. */
        organizationId: string
        /** Short action string used for auditing or routing purposes. */
        action: string
        /** Options forwarded to the mailer package to deliver the email. */
        emailDetails: MailerSendOptions
}
