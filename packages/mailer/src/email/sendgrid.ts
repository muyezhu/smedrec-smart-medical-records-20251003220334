import { MailService } from '@sendgrid/mail'

import type { MailDataRequired } from '@sendgrid/mail'

import { attachmentContentToBase64, hasContent, toAddressObject, toAddressObjectList } from './utils.js'
import type { MailAddress, MailMessage, Mailer, SendGridMailerOptions } from './types.js'

type SendGridRecipient = string | { email: string; name?: string }

type SendGridPayload = {
        from: SendGridRecipient
        to: SendGridRecipient | SendGridRecipient[]
        subject: string
        text?: string
        html?: string
        cc?: SendGridRecipient | SendGridRecipient[]
        bcc?: SendGridRecipient | SendGridRecipient[]
        replyTo?: SendGridRecipient
        headers?: Record<string, string>
        attachments?: {
                content: string
                filename: string
                type?: string
        }[]
        content?: {
                type: string
                value: string
        }[]
}

const toRecipient = (address: MailAddress): SendGridRecipient => {
        const object = toAddressObject(address)

        return object.name ? { email: object.email, name: object.name } : object.email
}

const toRecipientList = (value?: MailAddress | MailAddress[]): SendGridRecipient | SendGridRecipient[] | undefined => {
        const list = toAddressObjectList(value)

        if (!list || list.length === 0) {
                return undefined
        }

        const recipients = list.map((item) => (item.name ? { email: item.email, name: item.name } : item.email))

        return recipients.length === 1 ? recipients[0] : recipients
}

const toSendGridPayload = (message: MailMessage, defaultFrom?: MailMessage['from']): MailDataRequired => {
        const to = toRecipientList(message.to)

        if (!to) {
                throw new Error('SendGridMailer: at least one recipient must be provided.')
        }

        if (!hasContent(message)) {
                throw new Error('SendGridMailer: either a text or html body must be provided.')
        }

        const fromAddress = message.from ?? defaultFrom

        if (!fromAddress) {
                throw new Error('SendGridMailer: a valid "from" address must be provided.')
        }

        const payload: SendGridPayload = {
                from: toRecipient(fromAddress),
                to,
                subject: message.subject,
        }

        if (message.text) {
                payload.text = message.text
        }

        if (message.html) {
                payload.html = message.html
        }

        const cc = toRecipientList(message.cc)
        if (cc) {
                payload.cc = cc
        }

        const bcc = toRecipientList(message.bcc)
        if (bcc) {
                payload.bcc = bcc
        }

        const replyTo = toRecipientList(message.replyTo)
        if (replyTo) {
                payload.replyTo = Array.isArray(replyTo) ? replyTo[0] : replyTo
        }

        if (message.headers) {
                payload.headers = message.headers
        }

        if (message.attachments?.length) {
                payload.attachments = message.attachments.map((attachment) => ({
                        content: attachmentContentToBase64(attachment),
                        filename: attachment.filename,
                        type: attachment.mimeType,
                }))
        }

        if (!payload.text && !payload.html) {
                payload.content = [
                        {
                                type: 'text/plain',
                                value: message.text ?? '',
                        },
                ]
        }

        return payload as MailDataRequired
}

export class SendGridMailer implements Mailer {
        private readonly client: MailService

        constructor(private readonly options: SendGridMailerOptions) {
                if (!options?.apiKey) {
                        throw new Error('SendGridMailer: an API key must be provided.')
                }

                this.client = new MailService()
                this.client.setApiKey(options.apiKey)
        }

        async send(message: MailMessage): Promise<void> {
                const data = toSendGridPayload(message, this.options.from)

                await this.client.send(data)
        }
}
