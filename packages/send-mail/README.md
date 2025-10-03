# @repo/send-mail

A robust, production-ready email queuing service built on BullMQ and Redis for distributed, scalable email processing with built-in telemetry and error handling.

## Features

- **🚀 High-Performance Queue Management**: Leverages BullMQ for reliable job processing with automatic retries
- **📊 OpenTelemetry Integration**: Built-in distributed tracing and metrics collection for comprehensive observability
- **🔄 Automatic Retry Logic**: Configurable exponential backoff for failed email jobs
- **🏗️ TypeScript Native**: Full type safety with comprehensive TypeScript definitions
- **🔌 Redis-Based**: Utilizes Redis for persistent, distributed queue storage
- **📈 Real-time Status Monitoring**: Query queue status and job counts at any time
- **🛡️ Graceful Shutdown**: Proper connection cleanup and pending job handling
- **🎯 Event-Driven Architecture**: Perfect for microservices and event-sourced systems
- **💪 Resilient Error Handling**: Comprehensive error handling with detailed error messages
- **🔍 Job Tracking**: Unique job IDs for tracking and debugging email sends

## Installation

### Prerequisites

- Node.js >= 18.0.0
- Redis server (local or remote)
- pnpm (recommended) or npm/yarn

### Install the Package

Within a monorepo using pnpm workspaces:

```bash
# Navigate to your app or package directory
cd apps/your-app

# Add the send-mail package as a dependency
pnpm add '@repo/send-mail@workspace:*'
```

For standalone installation (if published):

```bash
npm install @repo/send-mail
# or
yarn add @repo/send-mail
# or
pnpm add @repo/send-mail
```

### Environment Variables

Configure the following environment variables:

```env
# Required for Redis connection (if not provided in constructor)
MAIL_REDIS_URL=redis://localhost:6379

# Optional: OpenTelemetry configuration
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
OTEL_SERVICE_NAME=my-mail-service
OTEL_EXPORTER_OTLP_HEADERS='{"Authorization":"Bearer token"}'
NODE_ENV=production
```

## Usage

### Basic Example

```typescript
import { SendMail } from '@repo/send-mail';
import type { SendMailEvent } from '@repo/send-mail';

// Initialize the mail service
const mailService = new SendMail('email-queue');

// Send an email
const emailEvent: SendMailEvent = {
  principalId: 'user-123',
  organizationId: 'org-456',
  action: 'welcome',
  emailDetails: {
    from: 'noreply@example.com',
    to: 'user@example.com',
    subject: 'Welcome to Our Service!',
    html: '<h1>Welcome!</h1><p>We\'re glad to have you.</p>',
    text: 'Welcome! We\'re glad to have you.' // Optional plain text version
  }
};

try {
  const job = await mailService.send(emailEvent);
  console.log(`Email queued successfully with job ID: ${job.id}`);
} catch (error) {
  console.error('Failed to queue email:', error);
}

// Cleanup on shutdown
process.on('SIGTERM', async () => {
  await mailService.closeConnection();
  process.exit(0);
});
```

### Advanced Configuration

```typescript
import { SendMail } from '@repo/send-mail';
import type { RedisOptions } from 'ioredis';

// Custom Redis configuration
const redisOptions: RedisOptions = {
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
  retryStrategy: (times) => Math.min(times * 50, 2000),
  tls: {
    // TLS options for secure connections
  }
};

const mailService = new SendMail(
  'priority-email-queue',
  'redis://username:password@redis-server:6380',
  redisOptions
);
```

### Multiple Recipients

```typescript
const broadcastEvent: SendMailEvent = {
  principalId: 'admin-001',
  organizationId: 'org-789',
  action: 'announcement',
  emailDetails: {
    from: 'announcements@example.com',
    to: ['user1@example.com', 'user2@example.com', 'user3@example.com'],
    subject: 'Important Announcement',
    html: '<h2>Company Update</h2><p>Please read this important update.</p>',
    text: 'Company Update: Please read this important update.'
  }
};

await mailService.send(broadcastEvent);
```

### Monitoring Queue Status

```typescript
const status = await mailService.getStatus();

console.log(`Queue: ${status.queueName}`);
console.log(`Connected: ${status.isConnected}`);
console.log(`Redis Status: ${status.redisStatus}`);
console.log('Job Counts:', {
  waiting: status.jobCounts.waiting,
  active: status.jobCounts.active,
  completed: status.jobCounts.completed,
  failed: status.jobCounts.failed,
  delayed: status.jobCounts.delayed
});
```

### Error Handling

```typescript
// Listen for Redis connection errors
process.on('sendmail:redis:error', ({ queue, error }) => {
  console.error(`Redis error on queue ${queue}:`, error);
  // Implement your error handling strategy
  // e.g., alert monitoring system, attempt reconnection, etc.
});

// Handle send errors
try {
  await mailService.send(emailEvent);
} catch (error) {
  if (error.message.includes('service has been closed')) {
    // Handle closed service
    console.error('Mail service is shut down');
  } else if (error.message.includes('Missing required fields')) {
    // Handle validation errors
    console.error('Invalid email event:', error.message);
  } else {
    // Handle other errors
    console.error('Unexpected error:', error);
  }
}
```

## Project Structure

```
packages/send-mail/
├── src/
│   ├── index.ts                 # Main package exports
│   ├── mail.ts                  # Core SendMail class implementation
│   ├── types.ts                 # TypeScript type definitions
│   ├── producer.inst.otlp.ts    # OpenTelemetry instrumentation setup
│   └── test/
│       ├── setup.ts             # Test environment setup
│       ├── unit/
│       │   ├── mail.test.ts    # Unit tests for SendMail class
│       │   ├── types.test.ts   # Type definition tests
│       │   └── producer.inst.otlp.test.ts  # Telemetry tests
│       └── integration/
│           └── mail.integration.test.ts    # Integration tests with Redis
├── package.json                 # Package configuration
├── tsconfig.json               # TypeScript configuration
├── vitest.config.ts            # Test configuration
└── README.md                   # This file
```

### Key Files

- **`mail.ts`**: Core implementation of the `SendMail` class with queue management, connection handling, and job submission
- **`types.ts`**: TypeScript interfaces defining the structure of email events
- **`producer.inst.otlp.ts`**: Configures OpenTelemetry for distributed tracing and metrics
- **`index.ts`**: Package entry point that exports all public APIs

## Dependencies

### Production Dependencies

| Package | Version | Purpose |
|---------|---------|---------|
| `bullmq` | 5.56.1 | Queue management and job processing |
| `bullmq-otel` | 1.0.1 | OpenTelemetry instrumentation for BullMQ |
| `ioredis` | 5.6.1 | Redis client with robust connection handling |
| `@opentelemetry/exporter-metrics-otlp-proto` | 0.202.0 | OTLP metrics exporter |
| `@opentelemetry/exporter-trace-otlp-proto` | 0.202.0 | OTLP trace exporter |
| `@opentelemetry/sdk-metrics` | 2.0.1 | Metrics SDK |
| `@opentelemetry/sdk-node` | 0.202.0 | Node.js OpenTelemetry SDK |
| `@repo/mailer` | workspace:* | Email provider abstraction layer |
| `@repo/hono-helpers` | workspace:* | Utility helpers |

### Development Dependencies

| Package | Version | Purpose |
|---------|---------|---------|
| `typescript` | 5.5.4 | TypeScript compiler |
| `vitest` | 3.2.4 | Test runner and assertion library |
| `tsup` | 8.5.0 | Build tool for TypeScript packages |
| `@types/node` | 24.0.10 | Node.js type definitions |

## API Reference

### `SendMail` Class

#### Constructor

```typescript
constructor(
  queueName: string,
  redisUrl?: string,
  redisConnectionOptions?: RedisOptions
)
```

- `queueName`: Name of the BullMQ queue (required)
- `redisUrl`: Redis connection URL (optional, defaults to `MAIL_REDIS_URL` env var)
- `redisConnectionOptions`: Additional Redis connection options (optional)

#### Methods

##### `send(eventDetails: SendMailEvent): Promise<Job<SendMailEvent>>`

Queues an email for processing.

- Returns: Promise resolving to the created job object
- Throws: Error if service is closed or validation fails

##### `getStatus(): Promise<ServiceStatus>`

Retrieves current service and queue status.

- Returns: Object containing connection status and job counts

##### `closeConnection(): Promise<void>`

Gracefully closes all connections and cleans up resources.

### Types

#### `SendMailEvent`

```typescript
interface SendMailEvent {
  principalId: string;        // User/principal identifier
  organizationId: string;      // Organization identifier
  action: string;             // Action type (e.g., 'welcome', 'password-reset')
  emailDetails: MailerSendOptions;  // Email configuration
}
```

#### `MailerSendOptions`

```typescript
interface MailerSendOptions {
  from: string;               // Sender email address
  to: string | string[];      // Recipient(s) email address(es)
  subject: string;            // Email subject
  html: string;               // HTML email content
  text?: string;              // Optional plain text content
}
```

## Testing

The package includes comprehensive unit and integration tests using Vitest.

### Running Tests

```bash
# Run all tests
pnpm test

# Run tests in watch mode
pnpm test -- --watch

# Run with coverage
pnpm test -- --coverage

# Run only unit tests
pnpm test -- src/test/unit

# Run only integration tests (requires Redis)
pnpm test -- src/test/integration

# Skip integration tests
SKIP_INTEGRATION_TESTS=true pnpm test
```

### Test Coverage

The package maintains high test coverage (>80%) across:
- Unit tests for core functionality
- Integration tests with real Redis instances
- Type safety tests
- Error handling scenarios
- OpenTelemetry instrumentation

## How to Contribute

We welcome contributions to improve the @repo/send-mail package! Here's how you can help:

### Bug Reports

1. Check existing issues to avoid duplicates
2. Create a new issue with:
   - Clear description of the bug
   - Steps to reproduce
   - Expected vs actual behavior
   - Environment details (Node version, OS, etc.)

### Feature Requests

1. Open an issue describing the feature
2. Explain the use case and benefits
3. Provide examples if possible

### Pull Requests

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Make your changes following our coding standards:
   - Add/update tests for new functionality
   - Ensure all tests pass: `pnpm test`
   - Update documentation as needed
   - Follow existing code style and conventions
4. Commit with clear messages: `git commit -m "feat: add new feature"`
5. Push to your fork: `git push origin feature/your-feature`
6. Open a pull request with:
   - Clear description of changes
   - Link to related issues
   - Any breaking changes noted

### Development Setup

```bash
# Clone the repository
git clone <repository-url>

# Install dependencies
pnpm install

# Run tests
pnpm test

# Build the package
pnpm build

# Lint code
pnpm check:lint

# Type check
pnpm check:types
```

## Examples

### Example: Welcome Email Flow

```typescript
// worker.ts - Email worker that processes the queue
import { Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { NodeMailer } from '@repo/mailer';
import type { SendMailEvent } from '@repo/send-mail';

const redis = new Redis(process.env.MAIL_REDIS_URL!);
const mailer = new NodeMailer({
  host: 'smtp.example.com',
  port: 587,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

const emailWorker = new Worker<SendMailEvent>(
  'email-queue',
  async (job) => {
    const { emailDetails, action, principalId } = job.data;
    
    console.log(`Processing ${action} email for user ${principalId}`);
    
    // Send the actual email
    await mailer.send(emailDetails);
    
    console.log(`Email sent successfully: Job ${job.id}`);
  },
  {
    connection: redis,
    concurrency: 5,
  }
);

emailWorker.on('completed', (job) => {
  console.log(`Job ${job.id} completed`);
});

emailWorker.on('failed', (job, err) => {
  console.error(`Job ${job?.id} failed:`, err);
});
```

### Example: Batch Email Processing

```typescript
// batch-sender.ts
import { SendMail } from '@repo/send-mail';
import type { SendMailEvent } from '@repo/send-mail';

const mailService = new SendMail('batch-email-queue');

async function sendBatchEmails(users: Array<{id: string, email: string, name: string}>) {
  const jobs = [];
  
  for (const user of users) {
    const event: SendMailEvent = {
      principalId: user.id,
      organizationId: 'org-main',
      action: 'newsletter',
      emailDetails: {
        from: 'newsletter@example.com',
        to: user.email,
        subject: 'Monthly Newsletter',
        html: `<h1>Hello ${user.name}!</h1><p>Here's your monthly update...</p>`,
        text: `Hello ${user.name}! Here's your monthly update...`
      }
    };
    
    jobs.push(mailService.send(event));
  }
  
  const results = await Promise.allSettled(jobs);
  
  const successful = results.filter(r => r.status === 'fulfilled').length;
  const failed = results.filter(r => r.status === 'rejected').length;
  
  console.log(`Batch complete: ${successful} sent, ${failed} failed`);
  
  return { successful, failed };
}
```

## TODO / Potential Improvements

While the package is production-ready, here are areas for potential enhancement:

- **Priority Queues**: Add support for different priority levels for urgent emails
- **Template Support**: Integrate with template engines for dynamic email content
- **Rate Limiting**: Implement rate limiting to respect provider limits
- **Dead Letter Queue**: Add DLQ support for persistently failing jobs
- **Webhook Support**: Add webhooks for job completion/failure events
- **Clustering**: Enhanced support for Redis Cluster deployments
- **Dashboard Integration**: Create a UI dashboard for queue monitoring
- **Metrics Aggregation**: More detailed metrics for performance monitoring
- **Multi-tenant Support**: Enhanced isolation for multi-tenant applications
- **Event Streaming**: Integration with event streaming platforms (Kafka, RabbitMQ)

## License

This project is licensed under the MIT License.

---

**Note**: This package is part of a larger monorepo project focused on medical records management. It provides the email queuing infrastructure used across various services in the ecosystem.