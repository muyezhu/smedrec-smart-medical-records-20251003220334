export type MailAddress = string | { name?: string; email: string }

export interface MailAttachment {
        filename: string
        /** Raw content for the attachment. Buffers will be converted automatically when required. */
        content: string | Uint8Array | ArrayBuffer
        mimeType?: string
        /** Used by providers that require base64 encoded payloads (e.g., SendGrid). */
        encoding?: 'base64'
}

export interface MailMessage {
        from: MailAddress
        to: MailAddress | MailAddress[]
        subject: string
        text?: string
        html?: string
        cc?: MailAddress | MailAddress[]
        bcc?: MailAddress | MailAddress[]
        replyTo?: MailAddress | MailAddress[]
        headers?: Record<string, string>
        attachments?: MailAttachment[]
}

export interface Mailer {
        send(message: MailMessage): Promise<void>
}

export type MailerConfig =
        | { type: 'node'; options: import('nodemailer/lib/smtp-transport').Options }
        | { type: 'worker'; options: import('worker-mailer').WorkerMailerOptions }
        | { type: 'resend'; options: ResendMailerOptions }
        | { type: 'sendgrid'; options: SendGridMailerOptions }

export interface ResendMailerOptions {
        apiKey: string
        from?: MailAddress
}

export interface SendGridMailerOptions {
        apiKey: string
        from?: MailAddress
}
