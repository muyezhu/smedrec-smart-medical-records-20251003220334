export { createMailer } from './email/factory.js'
export { NodeMailer } from './email/node.js'
export { ResendMailer } from './email/resend.js'
export { SendGridMailer } from './email/sendgrid.js'
export { WorkersMailer } from './email/workers.js'
export type {
        MailAddress,
        MailAttachment,
        Mailer,
        MailerConfig,
        MailMessage,
        ResendMailerOptions,
        SendGridMailerOptions,
} from './email/types.js'
