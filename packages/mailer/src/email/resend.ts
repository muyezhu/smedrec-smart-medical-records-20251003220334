import { Resend } from 'resend'

import type { CreateEmailOptions } from 'resend'

import { attachmentContentToBase64, formatAddress, formatAddressArray, formatAddressList, hasContent } from './utils.js'
import type { MailMessage, Mailer, ResendMailerOptions } from './types.js'

const toResendPayload = (message: MailMessage, defaultFrom?: MailMessage['from']): CreateEmailOptions => {
        const toList = formatAddressArray(message.to)

        if (!toList || toList.length === 0) {
                throw new Error('ResendMailer: at least one recipient must be provided.')
        }

        if (!hasContent(message)) {
                throw new Error('ResendMailer: either a text or html body must be provided.')
        }

        const fromAddress = message.from ?? defaultFrom

        if (!fromAddress) {
                throw new Error('ResendMailer: a valid "from" address must be provided.')
        }

        const payload: Partial<CreateEmailOptions> = {
                from: formatAddress(fromAddress),
                to: toList.length === 1 ? toList[0] : toList,
                subject: message.subject,
        }

        if (message.text) {
                payload.text = message.text
        }

        if (message.html) {
                payload.html = message.html
        }

        const cc = formatAddressArray(message.cc)
        if (cc && cc.length > 0) {
                payload.cc = cc.length === 1 ? cc[0] : cc
        }

        const bcc = formatAddressArray(message.bcc)
        if (bcc && bcc.length > 0) {
                payload.bcc = bcc.length === 1 ? bcc[0] : bcc
        }

        const replyTo = formatAddressList(message.replyTo)
        if (replyTo) {
                payload.replyTo = replyTo
        }

        if (message.headers) {
                payload.headers = message.headers
        }

        if (message.attachments?.length) {
                payload.attachments = message.attachments.map((attachment) => ({
                        filename: attachment.filename,
                        content: attachmentContentToBase64(attachment),
                        contentType: attachment.mimeType,
                }))
        }

        if (!payload.text && !payload.html) {
                throw new Error('ResendMailer: either a text or html body must be provided.')
        }

        return payload as CreateEmailOptions
}

export class ResendMailer implements Mailer {
        private readonly client: Resend

        constructor(private readonly options: ResendMailerOptions) {
                if (!options?.apiKey) {
                        throw new Error('ResendMailer: an API key must be provided.')
                }

                this.client = new Resend(options.apiKey)
        }

        async send(message: MailMessage): Promise<void> {
                const payload = toResendPayload(
                        { ...message, from: message.from ?? this.options.from ?? message.from },
                        this.options.from
                )

                const { error } = await this.client.emails.send(payload)

                if (error) {
                        throw new Error(`ResendMailer: failed to send email - ${error.message}`)
                }
        }
}
