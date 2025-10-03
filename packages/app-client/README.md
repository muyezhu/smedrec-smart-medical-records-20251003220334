# @repo/app-client

A secure TypeScript HTTP client library for making authenticated API requests with built-in retry logic, cookie-based authentication support, and encryption/decryption capabilities.

## Features

- ≡ƒöÆ **Cookie-based Authentication**: Automatic cookie handling with `credentials: 'include'`
- ≡ƒöä **Retry Logic**: Configurable exponential backoff for failed requests
- ≡ƒöÉ **Encryption/Decryption**: Built-in methods for encrypting and decrypting sensitive data
- ≡ƒôè **TypeScript Support**: Full TypeScript support with comprehensive type definitions
- ≡ƒîÉ **Streaming Support**: Option to handle streaming responses
- ΓÜí **Lightweight**: Minimal dependencies, tree-shakeable
- ≡ƒº¬ **Well Tested**: Comprehensive test suite with security-focused tests

## Installation

```bash
# Using pnpm (recommended)
pnpm add '@repo/app-client@workspace:*'

# Using npm
npm install '@repo/app-client@workspace:*'

# Using yarn
yarn add '@repo/app-client@workspace:*'
```

## Prerequisites

- Node.js >= 18.0.0
- TypeScript >= 5.0.0 (for TypeScript projects)
- A backend API that supports cookie-based authentication

## Usage

### Basic Setup

```typescript
import { AppClient } from '@repo/app-client'

// Initialize the client
const client = new AppClient({
  baseUrl: 'https://api.example.com',
  retries: 3,              // Number of retry attempts (default: 3)
  backoffMs: 100,          // Initial backoff delay in ms (default: 100)
  maxBackoffMs: 1000,      // Maximum backoff delay in ms (default: 1000)
  headers: {               // Custom headers (optional)
    'X-API-Version': '1.0'
  }
})
```

### Health Check

```typescript
// Check if the API is healthy
const health = await client.ok()
console.log(health) // { ok: true }
```

### Version Information

```typescript
// Get API version
const versionInfo = await client.version()
console.log(versionInfo) // { version: "1.2.3" }
```

### Encryption/Decryption

```typescript
// Encrypt sensitive data
const encrypted = await client.encrypt('my sensitive data')
console.log(encrypted) // { ciphertext: "encrypted_base64_string" }

// Decrypt data
const decrypted = await client.decrypt(encrypted.ciphertext)
console.log(decrypted) // { plaintext: "my sensitive data" }
```

### Custom Requests

```typescript
// Use the base request method for custom endpoints
const baseResource = new BaseResource({
  baseUrl: 'https://api.example.com'
})

// GET request
const data = await baseResource.request('/custom/endpoint')

// POST request with body
const result = await baseResource.request('/custom/endpoint', {
  method: 'POST',
  body: { key: 'value' }
})

// Stream response
const stream = await baseResource.request('/stream/endpoint', {
  stream: true
})
```

### Error Handling

```typescript
try {
  const result = await client.encrypt('data')
} catch (error) {
  if (error.message.includes('401')) {
    // Handle authentication error
  } else if (error.message.includes('429')) {
    // Handle rate limiting
  } else {
    // Handle other errors
  }
}
```

## Project Structure

```
packages/app-client/
Γö£ΓöÇΓöÇ src/
Γöé   Γö£ΓöÇΓöÇ base.ts          # BaseResource class with core HTTP functionality
Γöé   Γö£ΓöÇΓöÇ client.ts        # AppClient class with specific API methods
Γöé   Γö£ΓöÇΓöÇ types.ts         # TypeScript type definitions
Γöé   Γö£ΓöÇΓöÇ index.ts         # Main entry point
Γöé   ΓööΓöÇΓöÇ __tests__/       # Test files
Γöé       Γö£ΓöÇΓöÇ base.test.ts
Γöé       Γö£ΓöÇΓöÇ client.test.ts
Γöé       Γö£ΓöÇΓöÇ integration.test.ts
Γöé       Γö£ΓöÇΓöÇ security.test.ts
Γöé       ΓööΓöÇΓöÇ setup.ts
Γö£ΓöÇΓöÇ dist/                # Compiled output (generated)
Γö£ΓöÇΓöÇ package.json         # Package configuration
Γö£ΓöÇΓöÇ tsconfig.json        # TypeScript configuration
Γö£ΓöÇΓöÇ vitest.config.ts     # Vitest test configuration
ΓööΓöÇΓöÇ README.md           # This file
```

## API Reference

### `AppClient`

#### Constructor Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `baseUrl` | `string` | **required** | Base URL for all API requests |
| `retries` | `number` | `3` | Number of retry attempts for failed requests |
| `backoffMs` | `number` | `100` | Initial backoff delay between retries (ms) |
| `maxBackoffMs` | `number` | `1000` | Maximum backoff delay between retries (ms) |
| `headers` | `Record<string, string>` | `{}` | Custom headers to include with all requests |

#### Methods

##### `ok(): Promise<{ ok: boolean }>`
Checks the health status of the API.

##### `version(): Promise<VersionResponse>`
Retrieves the API version information.

##### `encrypt(plaintext: string): Promise<EncryptResponse>`
Encrypts a plaintext string.

##### `decrypt(ciphertext: string): Promise<DecryptResponse>`
Decrypts a ciphertext string.

### `BaseResource`

#### Methods

##### `request<T>(path: string, options?: RequestOptions): Promise<T>`
Makes an HTTP request with automatic retries and error handling.

**RequestOptions:**
- `method?: string` - HTTP method (GET, POST, etc.)
- `headers?: Record<string, string>` - Additional headers
- `body?: any` - Request body (automatically JSON stringified unless FormData)
- `stream?: boolean` - Return raw response for streaming
- `signal?: AbortSignal` - Abort signal for cancellation

## Dependencies

### Runtime Dependencies
- None (zero runtime dependencies for maximum compatibility)

### Development Dependencies
- `@repo/eslint-config`: Shared ESLint configuration
- `@repo/typescript-config`: Shared TypeScript configuration
- `@types/node`: Node.js type definitions
- `@vitest/coverage-v8`: Code coverage provider
- `msw`: Mock Service Worker for integration tests
- `tsup`: TypeScript bundler
- `typescript`: TypeScript compiler
- `vitest`: Test runner

## Security Considerations

### Current Security Features
1. **Cookie-based Authentication**: Uses `credentials: 'include'` for automatic cookie handling
2. **HTTPS Enforcement**: Should only be used with HTTPS endpoints in production
3. **Error Sanitization**: Basic error message handling (needs improvement)

### Known Security Issues & Recommendations

#### 1. **CSRF Protection**
**Issue**: No built-in CSRF token handling.
**Recommendation**: Implement CSRF token support for state-changing operations.

```typescript
// TODO: Add CSRF token support
const client = new AppClient({
  baseUrl: 'https://api.example.com',
  csrfToken: await fetchCsrfToken()
})
```

#### 2. **Input Validation**
**Issue**: No validation of baseUrl or request parameters.
**Recommendation**: Add URL validation to prevent SSRF attacks.

```typescript
// TODO: Validate URLs
function isValidUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return ['https:', 'http:'].includes(parsed.protocol)
  } catch {
    return false
  }
}
```

#### 3. **Error Information Leakage**
**Issue**: Server error details are exposed to the client.
**Recommendation**: Sanitize error messages in production.

#### 4. **Rate Limiting**
**Issue**: No client-side rate limiting.
**Recommendation**: Implement client-side rate limiting and respect `Retry-After` headers.

#### 5. **Authentication State**
**Issue**: No method to verify authentication status.
**Recommendation**: Add authentication verification methods.

### Best Practices

1. **Always use HTTPS** in production environments
2. **Implement proper CSRF protection** for cookie-based auth
3. **Validate and sanitize** all user inputs
4. **Handle errors gracefully** without exposing sensitive information
5. **Monitor and log** security-relevant events
6. **Keep dependencies updated** for security patches
7. **Use environment-specific configurations** for different security levels

## Testing

Run the test suite:

```bash
# Run all tests
pnpm test

# Run tests with coverage
pnpm test:coverage

# Run tests in watch mode
pnpm test -- --watch
```

## Contributing

1. **Fork the repository** and create your feature branch
2. **Write tests** for any new functionality
3. **Ensure all tests pass** with `pnpm test`
4. **Follow the existing code style** (enforced by ESLint)
5. **Update documentation** as needed
6. **Submit a pull request** with a clear description

### Development Setup

```bash
# Install dependencies
pnpm install

# Run tests
pnpm test

# Build the package
pnpm build

# Check types
pnpm check:types

# Lint code
pnpm check:lint
```

## TODO / Improvements

- [ ] Add CSRF token support for enhanced security
- [ ] Implement URL validation to prevent SSRF attacks
- [ ] Add request/response interceptors for middleware functionality
- [ ] Implement client-side rate limiting
- [ ] Add request caching mechanism
- [ ] Support for request/response transformation
- [ ] Add WebSocket support for real-time communication
- [ ] Implement request queuing for offline support
- [ ] Add more comprehensive error types and handling
- [ ] Support for multipart file uploads with progress tracking
- [ ] Add request timeout configuration
- [ ] Implement circuit breaker pattern for failing endpoints
- [ ] Add support for custom authentication schemes
- [ ] Implement response schema validation
- [ ] Add debug mode with request/response logging

## License

This project is licensed under the MIT License - see the [LICENSE](../../LICENSE) file in the repository root for details.

## Support

For questions, bug reports, or feature requests, please create an issue in the repository.