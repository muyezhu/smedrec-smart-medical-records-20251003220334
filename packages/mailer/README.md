# @repo/mailer

A shared package for sending emails from different providers, with support for both Node.js and Cloudflare Workers environments.

## Installation

To add this package as a dependency, run the following command from the app or package you want to use it in:

```sh
pnpm add '@repo/mailer@workspace:*'
```

## Usage

The `@repo/mailer` package uses a factory pattern to create mailer instances. You can create an instance by specifying a provider and providing the necessary options.

### Creating a Mailer Instance

Here's how to create a mailer instance using the `MailerFactory`:

```typescript
import { MailerFactory } from '@repo/mailer';

// For SMTP
const smtpMailer = MailerFactory.create('smtp', {
  host: 'smtp.example.com',
  port: 587,
  secure: false,
  auth: {
    user: 'user',
    pass: 'pass',
  },
});

// For Cloudflare Workers
const workersMailer = MailerFactory.create('workers', {
  dkim_domain: 'example.com',
  dkim_private_key: 'your-private-key',
  dkim_selector: 'mail',
  from: 'no-reply@example.com',
});

// For Resend
const resendMailer = MailerFactory.create('resend', {
  apiKey: 'your-resend-api-key',
});

// For SendGrid
const sendgridMailer = MailerFactory.create('sendgrid', {
  apiKey: 'your-sendgrid-api-key',
});
```

### Sending an Email

Once you have a mailer instance, you can send an email by calling the `send` method. The `msg` object will vary depending on the provider.

```typescript
await mailer.send({
  from: 'from@example.com',
  to: 'to@example.com',
  subject: 'Hello from @repo/mailer!',
  text: 'This is a test email.',
});
```

## Providers

The package supports the following providers:

- `smtp`: Uses `nodemailer` to send emails via an SMTP server.
- `workers`: Uses `worker-mailer` for compatibility with Cloudflare Workers.
- `resend`: Uses the `resend` SDK.
- `sendgrid`: Uses the `@sendgrid/mail` SDK.

For more detailed documentation on the options for each provider, please refer to the documentation in `apps/docs/docs/packages/mailer.md`.