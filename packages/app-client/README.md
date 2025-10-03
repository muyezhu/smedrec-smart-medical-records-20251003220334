# @repo/app-client

A TypeScript client for interacting with the application API. It provides a simple and convenient way to make authenticated requests, with built-in support for retries, error handling, and CSRF protection.

## Features

-   **Type-Safe:** Fully written in TypeScript for type safety and autocompletion.
-   **Authentication:** Automatically handles cookie-based authentication.
-   **CSRF Protection:** Includes support for CSRF tokens to protect against cross-site request forgery.
-   **Automatic Retries:** Failed requests are automatically retried with exponential backoff.
-   **Error Handling:** Provides clear error messages and avoids leaking sensitive information in production.
-   **Modern:** Uses `fetch` and supports modern JavaScript features like `AbortSignal`.

## Installation

To install the package, use your preferred package manager. This project uses `pnpm`, so it's recommended to use it for consistency.

```bash
pnpm add @repo/app-client@workspace:*
```

### Prerequisites

-   Node.js (LTS version recommended)
-   `pnpm` (or `npm`/`yarn`)

## Usage

First, you need to create an instance of the `AppClient`, providing the base URL of your API.

```typescript
import { AppClient } from '@repo/app-client';

const client = new AppClient({
  baseUrl: 'https://api.example.com',
  // Optionally provide a CSRF token
  csrfToken: 'your-csrf-token',
});
```

### Making Requests

You can use the client methods to make requests to the API.

```typescript
// Check if the API is available
const { ok } = await client.ok();
console.log('API is available:', ok);

// Get the API version
const { version } = await client.version();
console.log('API version:', version);

// Encrypt a string
const { ciphertext } = await client.encrypt('my-secret-text');
console.log('Encrypted text:', ciphertext);

// Decrypt a string
const { plaintext } = await client.decrypt(ciphertext);
console.log('Decrypted text:', plaintext);
```

### CSRF Protection

The client automatically includes a CSRF token in all non-`GET` requests if one is provided during initialization. The token is sent in the `X-CSRF-Token` header. You can provide the token as a string or as a function that returns a string.

```typescript
// Using a static token
const clientWithStaticToken = new AppClient({
  baseUrl: 'https://api.example.com',
  csrfToken: 'static-token',
});

// Using a function to get the token dynamically
const clientWithDynamicToken = new AppClient({
  baseUrl: 'https://api.example.com',
  csrfToken: () => document.querySelector('meta[name="csrf-token"]').content,
});
```

## Project Structure

```
packages/app-client/
├── src/
│   ├── base.ts         # Base resource class with request logic
│   ├── client.ts       # Main AppClient class
│   ├── index.ts        # Entry point for the package
│   └── types.ts        # TypeScript types and interfaces
├── tests/
│   ├── client.test.ts  # Unit tests for the AppClient
│   └── setup.ts        # Test setup file
├── package.json        # Package configuration and dependencies
├── tsconfig.json       # TypeScript configuration
└── vitest.config.ts    # Vitest configuration
```

## Dependencies

-   None (production)

### Dev Dependencies

-   `@repo/eslint-config`
-   `@repo/typescript-config`
-   `tsup`
-   `typescript`
-   `vitest`
-   `jsdom`

## How to Contribute

Contributions are welcome! Please follow these guidelines:

1.  **Fork the repository.**
2.  **Create a new branch** for your feature or bug fix.
3.  **Make your changes** and ensure that the tests pass.
4.  **Submit a pull request** with a clear description of your changes.

### Running Tests

To run the test suite, use the following command:

```bash
pnpm --filter @repo/app-client test
```

## License

This project is licensed under the **MIT License**. See the [LICENSE](LICENSE) file for more details.