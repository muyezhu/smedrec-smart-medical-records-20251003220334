# Mailer Package

The `@repo/mailer` package provides a unified interface for sending emails through various providers. It is designed to be used in both Node.js and Cloudflare Workers environments.

## Getting Started

First, ensure the package is added to your application or package:

```sh
pnpm add '@repo/mailer@workspace:*'
```

## Core Concepts

The package is built around a `MailerFactory` that creates a mailer instance for a specific provider. This approach allows you to easily switch between providers without changing your application code.

### MailerFactory

The `MailerFactory.create` method takes two arguments:

- `provider`: A string representing the mailer provider to use.
- `options`: An object containing the configuration for the selected provider.

## Supported Providers

The following providers are supported:

### SMTP (`smtp`)

This provider uses `nodemailer` to send emails through an SMTP server. It is suitable for Node.js environments.

**Options**

The `options` object for the `smtp` provider corresponds to the `SMTPTransport.Options` from `nodemailer`.

| Option | Type | Description |
| --- | --- | --- |
| `host` | `string` | The hostname of the SMTP server. |
| `port` | `number` | The port of the SMTP server. |
| `secure` | `boolean` | Whether to use a secure connection. |
| `auth` | `object` | An object with `user` and `pass` properties for authentication. |

**Example**

```typescript
import { MailerFactory } from '@repo/mailer';

const mailer = MailerFactory.create('smtp', {
  host: 'smtp.example.com',
  port: 587,
  secure: false,
  auth: {
    user: 'your-username',
    pass: 'your-password',
  },
});

await mailer.send({
  from: 'sender@example.com',
  to: 'recipient@example.com',
  subject: 'Test Email',
  text: 'This is a test.',
});
```

### Cloudflare Workers (`workers`)

This provider uses `worker-mailer` and is optimized for the Cloudflare Workers environment.

**Options**

The `options` object for the `workers` provider corresponds to the `WorkerMailerOptions` from `worker-mailer`.

| Option | Type | Description |
| --- | --- | --- |
| `dkim_domain` | `string` | The domain for DKIM signing. |
| `dkim_private_key` | `string` | The private key for DKIM signing. |
| `dkim_selector` | `string` | The selector for DKIM. |
| `from` | `string` | The default "from" email address. |

**Example**

```typescript
import { MailerFactory } from '@repo/mailer';

const mailer = MailerFactory.create('workers', {
  dkim_domain: 'example.com',
  dkim_private_key: 'your-private-key',
  dkim_selector: 'mail',
  from: 'no-reply@example.com',
});

await mailer.send({
  to: 'recipient@example.com',
  subject: 'Test Email',
  content: 'This is a test.',
});
```

### Resend (`resend`)

This provider uses the `resend` SDK to send emails.

**Options**

| Option | Type | Description |
| --- | --- | --- |
| `apiKey` | `string` | Your Resend API key. |
| `options`| `CreateEmailRequestOptions` | Additional options for the Resend API. |

**Example**

```typescript
import { MailerFactory } from '@repo/mailer';

const mailer = MailerFactory.create('resend', {
  apiKey: 'your-resend-api-key',
});

await mailer.send({
  from: 'sender@example.com',
  to: 'recipient@example.com',
  subject: 'Test Email',
  text: 'This is a test.',
});
```

### SendGrid (`sendgrid`)

This provider uses the `@sendgrid/mail` SDK to send emails.

**Options**

| Option | Type | Description |
| --- | --- | --- |
| `apiKey` | `string` | Your SendGrid API key. |

**Example**

```typescript
import { MailerFactory } from '@repo/mailer';

const mailer = MailerFactory.create('sendgrid', {
  apiKey: 'your-sendgrid-api-key',
});

await mailer.send({
  from: 'sender@example.com',
  to: 'recipient@example.com',
  subject: 'Test Email',
  text: 'This is a test.',
});
```