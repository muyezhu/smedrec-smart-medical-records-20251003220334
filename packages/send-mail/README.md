# @repo/send-mail

A lightweight service wrapper around [BullMQ](https://docs.bullmq.io/) that enqueues "send mail" events. It centralises Redis
configuration, OpenTelemetry instrumentation, and typed payloads so that applications inside the monorepo can reliably request
email deliveries without duplicating queue logic.

## Features

- **Typed mail events** – The `SendMailEvent` interface ensures every enqueued job contains the metadata required by the mailer
  worker.
- **Redis connection management** – Sensible defaults (including `maxRetriesPerRequest: null`) and graceful shutdown helpers are
  provided out of the box.
- **OpenTelemetry instrumentation** – Queue instances automatically include BullMQ telemetry exporters configured for the mail
  producer.
- **Actionable errors** – Custom error classes surface configuration, enqueue, and shutdown problems with additional context for
  consumers.
- **Tree-shakeable exports** – Everything is re-exported from `src/index.ts`, keeping downstream imports ergonomic.

## Installation

1. Ensure the workspace dependencies are installed at the root of the monorepo:

   ```bash
   pnpm install
   ```

2. Add the package to another workspace project (app or package):

   ```bash
   pnpm add '@repo/send-mail@workspace:*'
   ```

3. Configure the Redis connection URL in the target runtime. You can either pass the URL directly when constructing `SendMail` or
   set the `MAIL_REDIS_URL` environment variable.

4. (Optional) Override Redis connection options by passing a third argument to the constructor if you require TLS, ACLs, or
   custom retry behaviour.

## Usage

```ts
import { SendMail } from '@repo/send-mail'
import type { SendMailEvent } from '@repo/send-mail'

const mailQueue = new SendMail('mail-queue', 'redis://localhost:6379')

const event: SendMailEvent = {
        principalId: 'user-1',
        organizationId: 'org-1',
        action: 'welcome-email',
        emailDetails: {
                from: 'no-reply@example.com',
                to: 'user@example.com',
                subject: 'Welcome!',
                text: 'Thanks for joining our platform.',
        },
}

await mailQueue.send(event)

// When your service shuts down:
await mailQueue.closeConnection()
```

### Error handling

- A `MissingRedisUrlError` is thrown if the package cannot resolve a Redis URL from constructor arguments or environment
  variables.
- Queue failures (for example when Redis is unavailable) raise a `QueueAddError` with the original `cause` attached.
- Shutdown problems raise a `RedisCloseError`, again with the original `cause` for easier logging.

Consumers should catch these specific errors to provide tailored recovery or messaging.

## Project structure

```
packages/send-mail/
├── src/
│   ├── index.ts              # Barrel exports for the public API
│   ├── mail.ts               # SendMail service implementation and error classes
│   ├── producer.inst.otlp.ts # OpenTelemetry SDK bootstrap (optional runtime helper)
│   ├── types.ts              # Shared TypeScript types for queued events
│   └── test/
│       └── unit/
│           └── mail.test.ts  # Vitest suite covering constructor, queueing, and shutdown behaviour
├── package.json
├── tsconfig.json
├── vitest.config.ts
└── README.md
```

## Dependencies

- `bullmq@5.56.1`
- `bullmq-otel@1.0.1`
- `ioredis@5.6.1`
- `@opentelemetry/exporter-metrics-otlp-proto@0.202.0`
- `@opentelemetry/exporter-trace-otlp-proto@0.202.0`
- `@opentelemetry/sdk-metrics@2.0.1`
- `@opentelemetry/sdk-node@0.202.0`
- Workspace dependencies: `@repo/mailer`, `@repo/hono-helpers`

Refer to `package.json` for the authoritative list.

## Testing

This package uses [Vitest](https://vitest.dev/) following the testing guidelines in `.rules/testing-patterns.mdc`. To run the
suite:

```bash
pnpm --filter @repo/send-mail test
```

Tests mock BullMQ and ioredis so they can run locally without an external Redis instance.

## How to contribute

1. Fork the repository and create a topic branch.
2. Follow the established linting, typing, and testing commands (`pnpm --filter @repo/send-mail check:lint`, `check:types`, and
   `test`).
3. Ensure new code paths include unit tests where practical.
4. Submit a pull request describing your changes and any follow-up considerations.
5. For bug reports or feature requests, open a GitHub issue with reproduction steps or detailed acceptance criteria.

## License

This project is licensed under the [MIT License](../../LICENSE).

## Examples and future improvements

- **Telemetry endpoints** – The OpenTelemetry bootstrap currently points to a shared collector URL. Consider externalising these
  endpoints via configuration for different environments.
- **Queue configuration** – If downstream services require custom BullMQ job options (delays, priorities, etc.), expose optional
  overrides via the `send` method or constructor.
- **Worker reference** – Pair this package with a worker implementation that consumes the queued events and delivers emails using
  `@repo/mailer`.

If you build additional examples or usage patterns, feel free to contribute them to this README.
