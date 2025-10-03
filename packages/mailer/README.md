# @repo/mailer

A shared email abstraction that provides a consistent API for sending emails from Node.js services, background workers, and Clo
udflare Workers. It wraps the SMTP-based transport packages we already use (`nodemailer` for Node.js and `worker-mailer` for Wor
kers) and adds support for third-party transactional providers such as Resend and SendGrid.

## Installation

To add the package to another workspace project run:

```bash
pnpm add '@repo/mailer@workspace:*'
```

## Core Concepts

- **`MailMessage`** – A provider-agnostic description of an email message. It supports `to`, `cc`, `bcc`, `replyTo`, `text`, `h
tml`, and attachments.
- **Provider-specific mailers** – Dedicated classes (`NodeMailer`, `WorkersMailer`, `ResendMailer`, `SendGridMailer`) that impl
ement a `send(message: MailMessage)` method.
- **`createMailer` factory** – Convenience helper that instantiates the proper mailer based on a configuration object.

No global state or environment variables are read by the package. Each mailer receives the configuration it needs when it is cr
eated, which makes the code predictable and easy to test.

## Usage

### SMTP (Node.js runtimes)

```ts
import { NodeMailer } from '@repo/mailer'

const mailer = new NodeMailer({
  host: 'smtp.mailtrap.io',
  port: 587,
  auth: {
    user: process.env.SMTP_USER!,
    pass: process.env.SMTP_PASS!,
  },
})

await mailer.send({
  from: 'notifications@example.com',
  to: 'user@example.com',
  subject: 'Welcome!',
  text: 'Thanks for signing up.',
})
```

### SMTP (Cloudflare Workers)

`WorkerMailer` avoids the Node.js APIs that `nodemailer` depends on. Usage mirrors the Node.js example but relies on `worker-mai
ler` options.

```ts
import { WorkersMailer } from '@repo/mailer'

const mailer = new WorkersMailer({
  host: env.SMTP_HOST,
  port: Number(env.SMTP_PORT),
  secure: true,
  credentials: {
    username: env.SMTP_USERNAME,
    password: env.SMTP_PASSWORD,
  },
})

await mailer.send({
  from: { name: 'Smart Medical Records', email: 'no-reply@example.com' },
  to: ['user@example.com'],
  subject: 'Weekly digest',
  html: renderDigestHtml(),
})
```

### Resend

```ts
import { ResendMailer } from '@repo/mailer'

const mailer = new ResendMailer({ apiKey: env.RESEND_API_KEY })

await mailer.send({
  from: 'Smart Medical Records <no-reply@example.com>',
  to: 'user@example.com',
  subject: 'Password reset',
  html: renderResetEmail(),
})
```

### SendGrid

```ts
import { SendGridMailer } from '@repo/mailer'

const mailer = new SendGridMailer({ apiKey: env.SENDGRID_API_KEY })

await mailer.send({
  from: 'Smart Medical Records <no-reply@example.com>',
  to: 'user@example.com',
  subject: 'Your invoice',
  text: 'Please see the attached invoice.',
  attachments: [
    {
      filename: 'invoice.pdf',
      content: pdfBuffer,
      mimeType: 'application/pdf',
    },
  ],
})
```

### Using the Factory

```ts
import { createMailer } from '@repo/mailer'

const mailer = createMailer({
  type: 'node',
  options: {
    host: 'smtp.mailtrap.io',
    port: 587,
  },
})
```

The returned instance exposes the same `send` method regardless of the provider.

## Attachments

Attachments accept strings, `Uint8Array`, or `ArrayBuffer` content. When a binary value is supplied the package automatically en
codes the content to Base64 for providers that require it.

For Workers, the attachment content must ultimately be serialisable to a string. If you already store attachment content as Ba
se64, set `encoding: 'base64'` to avoid double encoding.

## Error Handling

Every mailer throws a descriptive error if required configuration is missing or the provider fails to send the message. Wrap `a
wait mailer.send(...)` in your own retry or logging logic to handle failures gracefully.
