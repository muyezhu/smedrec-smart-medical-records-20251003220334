import type { MailAddress, MailAttachment, MailMessage } from './types.js'

export const toAddressArray = (value?: MailAddress | MailAddress[]): MailAddress[] => {
        if (!value) {
                return []
        }

        return Array.isArray(value) ? value : [value]
}

export const formatAddress = (address: MailAddress): string => {
        if (typeof address === 'string') {
                return address
        }

        return address.name ? `${address.name} <${address.email}>` : address.email
}

export const formatAddressList = (value?: MailAddress | MailAddress[]): string | string[] | undefined => {
        if (!value) {
                return undefined
        }

        const addresses = toAddressArray(value).map(formatAddress)

        return addresses.length === 1 ? addresses[0] : addresses
}

export const formatAddressArray = (value?: MailAddress | MailAddress[]): string[] | undefined => {
        if (!value) {
                return undefined
        }

        const addresses = toAddressArray(value).map(formatAddress)

        return addresses.length > 0 ? addresses : undefined
}

export const toAddressObject = (address: MailAddress): { name?: string; email: string } => {
        if (typeof address === 'string') {
                return { email: address }
        }

        return address
}

export const toAddressObjectList = (
        value?: MailAddress | MailAddress[]
): { name?: string; email: string }[] | undefined => {
        if (!value) {
                return undefined
        }

        const list = toAddressArray(value).map(toAddressObject)

        return list.length > 0 ? list : undefined
}

const getBuffer = (): typeof import('node:buffer').Buffer | undefined => {
        return (globalThis as unknown as { Buffer?: typeof import('node:buffer').Buffer }).Buffer
}

const base64FromUint8Array = (input: Uint8Array): string => {
        const BufferCtor = getBuffer()

        if (BufferCtor) {
                return BufferCtor.from(input).toString('base64')
        }

        let binary = ''
        input.forEach((byte) => {
                binary += String.fromCharCode(byte)
        })

        if (typeof btoa !== 'undefined') {
                return btoa(binary)
        }

        throw new Error('Base64 encoding is not supported in the current runtime')
}

export const attachmentContentToBase64 = (attachment: MailAttachment): string => {
        if (typeof attachment.content === 'string') {
                if (attachment.encoding === 'base64') {
                        return attachment.content
                }

                const BufferCtor = getBuffer()

                if (BufferCtor) {
                        return BufferCtor.from(attachment.content).toString('base64')
                }

                if (typeof btoa !== 'undefined') {
                        return btoa(attachment.content)
                }

                throw new Error('Base64 encoding is not supported in the current runtime')
        }

        const bytes = attachment.content instanceof Uint8Array
                ? attachment.content
                : new Uint8Array(attachment.content)

        return base64FromUint8Array(bytes)
}

export const hasContent = (message: MailMessage): boolean => Boolean(message.text || message.html)
