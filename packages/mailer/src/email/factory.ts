import type { Mailer, MailerConfig } from './types.js'
import { NodeMailer } from './node.js'
import { ResendMailer } from './resend.js'
import { SendGridMailer } from './sendgrid.js'
import { WorkersMailer } from './workers.js'

export const createMailer = (config: MailerConfig): Mailer => {
        switch (config.type) {
                case 'node':
                        return new NodeMailer(config.options)
                case 'worker':
                        return new WorkersMailer(config.options)
                case 'resend':
                        return new ResendMailer(config.options)
                case 'sendgrid':
                        return new SendGridMailer(config.options)
                default:
                        throw new Error('MailerFactory: unsupported mailer type provided.')
        }
}
