# @repo/app-client

A hardened TypeScript HTTP client used by Smart Medical Records applications to communicate with the App API. It automatically replays failed requests with exponential backoff, sends authentication cookies through the Fetch API, and protects against common client-side security pitfalls.

## Features

- ✅ Configurable retry logic with exponential backoff for transient failures
- ✅ Centralised request helper that automatically includes authentication cookies (`credentials: 'include'`)
- ✅ Automatic JSON serialisation and parsing with support for streaming and `FormData`
- ✅ Strict origin validation to prevent cookie leakage to untrusted domains
- ✅ HTTPS enforcement for non-local environments
- ✅ Type-safe response helpers for version, encryption, and decryption flows

## Installation

1. Ensure you have [pnpm](https://pnpm.io/) installed (the monorepo uses pnpm workspaces).
2. From the repository root, install dependencies:

   ```sh
   pnpm install
   ```

3. Add the client as a workspace dependency in the package that needs it:

   ```sh
   pnpm add '@repo/app-client@workspace:*'
   ```

## Usage

```ts
import { AppClient } from '@repo/app-client'

const client = new AppClient({
        baseUrl: 'https://api.smart-medical-records.example',
})

// Performs a health check request
const status = await client.ok()

// Encrypt and decrypt secrets
const { ciphertext } = await client.encrypt('sensitive-value')
const { plaintext } = await client.decrypt(ciphertext)
```

### Sending authenticated requests from the browser

The client sets `credentials: 'include'`, so cookies managed by the browser are attached to every same-origin request. Combine this with HTTPS-only origins to prevent session hijacking:

```ts
const client = new AppClient({
        baseUrl: 'https://app.smart-medical-records.com/api/',
        headers: {
                'X-Requested-With': 'smart-medical-records-web',
        },
})

await client.request('/patients', { method: 'GET' })
```

## Project Structure

```
packages/app-client
├── src
│   ├── base.ts       # Core HTTP helper with retries and security validation
│   ├── client.ts     # High-level API surface (ok/version/encrypt/decrypt)
│   ├── types.ts      # Shared TypeScript interfaces for request/response types
│   └── index.ts      # Barrel exports for consumers
├── README.md         # This documentation
├── package.json      # Package metadata, build and test scripts
├── tsconfig.json     # TypeScript configuration extending the repo base
└── vitest.config.ts  # Vitest configuration for the package test suite
```

## Running Tests

The package ships with Vitest tests that exercise the retry logic, streaming support, header handling, and security guards.

```sh
pnpm --filter @repo/app-client test
```

## Dependencies

- Runtime: none (relies on the global Fetch API available in modern runtimes)
- Dev:
  - `typescript@5.8.3`
  - `tsup@8.5.0`
  - `vitest@3.2.4`
  - `@repo/eslint-config@workspace:*`
  - `@repo/typescript-config@workspace:*`

## Security Considerations

- The client rejects insecure (`http://`) base URLs unless they target recognised localhost domains. This prevents leaking authentication cookies over plaintext connections.
- Every request is resolved against the configured `baseUrl` and must remain on the same origin. Supplying an absolute URL (e.g. `https://attacker.com`) now throws before any network call can occur, mitigating header/cookie exfiltration.
- `FormData` payloads automatically drop the JSON `Content-Type` header so that Fetch can compute the correct multipart boundary.
- When adding new endpoints, prefer POST or PUT for state-changing actions and ensure server-side CSRF protections remain enabled, since cookies are always sent.

## Contributing

1. Fork the repository and create a feature branch.
2. Make your changes with accompanying tests or documentation updates.
3. Run `pnpm lint`, `pnpm typecheck`, and the package test suite (`pnpm --filter @repo/app-client test`).
4. Submit a pull request describing the motivation, changes, and security considerations for reviewers.

## TODO

- Extend the client with typed helpers for additional API resources once endpoints stabilise.
- Consider exposing a hook or callback for observability (e.g. logging retry attempts).

## License

This project is licensed under the [MIT License](../../LICENSE).

