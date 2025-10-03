import { WorkerMailer } from 'worker-mailer'

import type { EmailOptions, WorkerMailerOptions } from 'worker-mailer'

import { attachmentContentToBase64, hasContent, toAddressObject, toAddressObjectList } from './utils.js'
import type { MailMessage, Mailer } from './types.js'

const toWorkerEmailOptions = (message: MailMessage): EmailOptions => {
        const to = toAddressObjectList(message.to)

        if (!to || to.length === 0) {
                throw new Error('WorkersMailer: at least one recipient must be provided.')
        }

        if (!hasContent(message)) {
                throw new Error('WorkersMailer: either a text or html body must be provided.')
        }

        const [replyTo] = toAddressObjectList(message.replyTo) ?? []

        return {
                from: toAddressObject(message.from),
                to,
                subject: message.subject,
                text: message.text,
                html: message.html,
                cc: toAddressObjectList(message.cc),
                bcc: toAddressObjectList(message.bcc),
                reply: replyTo,
                headers: message.headers,
                attachments: message.attachments?.map((attachment) => ({
                        filename: attachment.filename,
                        content: attachmentContentToBase64(attachment),
                        mimeType: attachment.mimeType,
                })),
        }
}

export class WorkersMailer implements Mailer {
        constructor(private readonly smtpConnectionOptions: WorkerMailerOptions) {
                if (!smtpConnectionOptions) {
                        throw new Error('WorkersMailer: SMTP connection options must be provided.')
                }
        }

        async send(message: MailMessage): Promise<void> {
                const mailer = await WorkerMailer.connect(this.smtpConnectionOptions)
                const payload = toWorkerEmailOptions(message)

                await mailer.send(payload)
        }
}
