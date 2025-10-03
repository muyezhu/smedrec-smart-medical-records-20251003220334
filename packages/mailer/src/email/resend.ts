import { Resend } from 'resend'

import type { Mailer } from '../types.js'
import type { CreateEmailOptions, CreateEmailRequestOptions } from 'resend/build/src/emails/interfaces'

export type ResendMailerOptions = {
	apiKey: string
	options?: CreateEmailRequestOptions
}

export class ResendMailer implements Mailer {
	private resend: Resend
	private options?: CreateEmailRequestOptions

	constructor(options: ResendMailerOptions) {
		this.resend = new Resend(options.apiKey)
		this.options = options.options
	}

	async send(msg: CreateEmailOptions): Promise<void> {
		await this.resend.emails.send(msg, this.options)
	}
}