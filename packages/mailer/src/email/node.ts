import nodemailer from 'nodemailer'

import type { SendMailOptions } from 'nodemailer'
import type SMTPTransport from 'nodemailer/lib/smtp-transport'

import { formatAddress, formatAddressList } from './utils.js'
import type { MailAttachment, MailMessage, Mailer } from './types.js'

const getBuffer = (): typeof import('node:buffer').Buffer | undefined => {
        return (globalThis as unknown as { Buffer?: typeof import('node:buffer').Buffer }).Buffer
}

const toNodemailerAttachment = (attachment: MailAttachment): NonNullable<SendMailOptions['attachments']>[number] => {
        if (typeof attachment.content === 'string') {
                return {
                        filename: attachment.filename,
                        content: attachment.content,
                        contentType: attachment.mimeType,
                        encoding: attachment.encoding,
                }
        }

        const BufferCtor = getBuffer()

        if (!BufferCtor) {
                throw new Error('Binary attachments require Buffer support in the current runtime.')
        }

        const buffer =
                attachment.content instanceof Uint8Array
                        ? BufferCtor.from(attachment.content)
                        : BufferCtor.from(attachment.content)

        return {
                filename: attachment.filename,
                content: buffer,
                contentType: attachment.mimeType,
        }
}

const toSendMailOptions = (message: MailMessage): SendMailOptions => {
        return {
                from: formatAddress(message.from),
                to: formatAddressList(message.to),
                subject: message.subject,
                text: message.text,
                html: message.html,
                cc: formatAddressList(message.cc),
                bcc: formatAddressList(message.bcc),
                replyTo: formatAddressList(message.replyTo),
                headers: message.headers,
                attachments: message.attachments?.map(toNodemailerAttachment),
        }
}

export class NodeMailer implements Mailer {
        constructor(private readonly smtpConnectionOptions: SMTPTransport.Options) {
                if (!smtpConnectionOptions) {
                        throw new Error('NodeMailer: SMTP connection options must be provided.')
                }
        }

        async send(message: MailMessage): Promise<void> {
                const transport = nodemailer.createTransport(this.smtpConnectionOptions)
                const mailOptions = toSendMailOptions(message)

                await transport.sendMail(mailOptions)

                if ('close' in transport && typeof transport.close === 'function') {
                        transport.close()
                }
        }
}
