import sgMail from '@sendgrid/mail'

import type { Mailer } from '../types.js'
import type { MailDataRequired } from '@sendgrid/mail'

export type SendgridMailerOptions = {
	apiKey: string
}

export class SendGridMailer implements Mailer {
	constructor(options: SendgridMailerOptions) {
		sgMail.setApiKey(options.apiKey)
	}

	async send(msg: MailDataRequired | MailDataRequired[]): Promise<void> {
		await sgMail.send(msg)
	}
}