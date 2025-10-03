import { NodeMailer } from './email/node.js'
import { ResendMailer } from './email/resend.js'
import { SendGridMailer } from './email/sendgrid.js'
import { WorkersMailer } from './email/workers.js'
import type { ResendMailerOptions } from './email/resend.js'
import type { SendgridMailerOptions } from './email/sendgrid.js'
import type { Mailer } from './types.js'
import type { WorkerMailerOptions } from 'worker-mailer'
import type { Options as SmtpOptions } from 'nodemailer/lib/smtp-transport'

export type MailerProvider = 'smtp' | 'workers' | 'resend' | 'sendgrid'
export type MailerOptions =
	| SmtpOptions
	| WorkerMailerOptions
	| ResendMailerOptions
	| SendgridMailerOptions

export class MailerFactory {
	static create(provider: MailerProvider, options: MailerOptions): Mailer {
		switch (provider) {
			case 'smtp':
				return new NodeMailer(options as SmtpOptions)
			case 'workers':
				return new WorkersMailer(options as WorkerMailerOptions)
			case 'resend':
				return new ResendMailer(options as ResendMailerOptions)
			case 'sendgrid':
				return new SendGridMailer(options as SendgridMailerOptions)
			default:
				throw new Error(`Unsupported mailer provider: ${provider}`)
		}
	}
}