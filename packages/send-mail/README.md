# Send Mail Service

A robust and scalable service for queueing email-sending tasks using BullMQ, backed by Redis. This package is designed to be used within a Node.js environment and provides a simple interface for adding email jobs to a queue, with built-in support for OpenTelemetry.

## Features

-   **Email Job Queuing**: Easily queue email sending tasks to be processed asynchronously.
-   **Redis-Backed**: Utilizes Redis for a persistent and reliable queueing mechanism via BullMQ.
-   **Scalable**: Designed to handle a high volume of email tasks in a distributed system.
-   **OpenTelemetry Support**: Integrated with `bullmq-otel` for tracing and monitoring.
-   **Simple API**: A straightforward and easy-to-use client for sending mail events.
-   **Resilient**: Includes error handling for Redis connections and job submissions.

## Installation

This package is part of a monorepo and is intended for internal use. To install dependencies for this and all other packages, run the following command from the root of the repository:

```bash
pnpm install
```

## Usage

To use the `SendMail` client, you need to have a Redis instance running and accessible. The client can be configured via a Redis URL or by setting the `MAIL_REDIS_URL` environment variable.

Here is a basic example of how to instantiate the client and send an email event:

```typescript
import { SendMail } from '@repo/send-mail';

// Create a new instance of the SendMail client
// The queue name should correspond to the BullMQ worker that processes these jobs.
const mailer = new SendMail('email-queue');

// Send an email event
await mailer.send({
  principalId: 'user-123',
  organizationId: 'org-456',
  action: 'user-registration',
  emailDetails: {
    to: 'test@example.com',
    subject: 'Welcome!',
    html: '<p>Welcome to our platform!</p>',
  },
});

// It is important to close the connection when your application is shutting down.
await mailer.closeConnection();
```

## Project Structure

The project is structured as follows:

```
packages/send-mail/
├── src/
│   ├── index.ts        # Main entry point, exports the public API
│   ├── mail.ts         # Core logic for the SendMail client
│   ├── types.ts        # TypeScript types and interfaces
│   └── ...
├── tests/
│   ├── mail.test.ts    # Unit tests for the SendMail client
│   └── setup.ts        # Test setup file for mocks
├── package.json        # Project metadata and dependencies
├── tsconfig.json       # TypeScript configuration
└── vitest.config.ts    # Vitest test runner configuration
```

-   **`src/`**: Contains the main source code for the package.
-   **`tests/`**: Includes all the unit tests for the `SendMail` class.
-   **`package.json`**: Lists the project's dependencies and scripts.

## Dependencies

This package relies on several key external libraries:

-   [bullmq](https://github.com/taskforcesh/bullmq): A robust and fast job queue system for Node.js, built on top of Redis.
-   [ioredis](https://github.com/luin/ioredis): A high-performance Redis client for Node.js.
-   [bullmq-otel](https://github.com/nearform/bullmq-otel): OpenTelemetry instrumentation for BullMQ.

For a complete list of dependencies and their versions, please refer to the `package.json` file.

## How to Contribute

We welcome contributions to improve this package! If you have suggestions for improvements or encounter any issues, please feel free to open an issue or submit a pull request.

1.  **Bug Reports**: When reporting a bug, please include a clear description of the issue, steps to reproduce it, and any relevant logs or error messages.
2.  **Feature Requests**: We are open to new ideas! If you have a feature you'd like to see added, please open an issue to discuss it.
3.  **Pull Requests**: For any code changes, please submit a pull request with a clear description of the changes and why they are needed.

## License

This project is licensed under the **MIT License**. See the [LICENSE](LICENSE) file for more details.