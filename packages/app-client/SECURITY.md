# Security Recommendations for @repo/app-client

This document outlines security considerations and recommendations for the `@repo/app-client` package.

## Current Security Issues

### 1. **Missing CSRF Protection** (HIGH PRIORITY)
The client uses cookie-based authentication but lacks CSRF token handling.

**Risk**: Cross-Site Request Forgery attacks where malicious sites can make requests on behalf of authenticated users.

**Recommendation**:
```typescript
// Add CSRF token to all state-changing requests
interface ClientOptions {
  // ... existing options
  csrfTokenProvider?: () => Promise<string>
}

// In request method
if (options.method !== 'GET' && this.options.csrfTokenProvider) {
  const csrfToken = await this.options.csrfTokenProvider()
  headers['X-CSRF-Token'] = csrfToken
}
```

### 2. **No Input Validation** (HIGH PRIORITY)
The `baseUrl` parameter is not validated, potentially allowing SSRF attacks.

**Risk**: Server-Side Request Forgery where attackers can make the client request internal resources.

**Recommendation**:
```typescript
function validateBaseUrl(url: string): void {
  const parsed = new URL(url)
  
  // Reject non-HTTPS in production
  if (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:') {
    throw new Error('HTTPS required in production')
  }
  
  // Reject internal IPs and localhost
  const hostname = parsed.hostname
  if (['localhost', '127.0.0.1', '0.0.0.0', '::1'].includes(hostname)) {
    throw new Error('Invalid hostname')
  }
  
  // Reject private IP ranges
  if (/^(10\.|172\.(1[6-9]|2[0-9]|3[0-1])\.|192\.168\.)/.test(hostname)) {
    throw new Error('Private IP addresses not allowed')
  }
}
```

### 3. **Error Information Leakage** (MEDIUM PRIORITY)
Server errors are directly exposed to the client, potentially revealing sensitive information.

**Risk**: Information disclosure through detailed error messages, stack traces, or internal system details.

**Recommendation**:
```typescript
// Sanitize error messages
function sanitizeError(error: any): Error {
  const message = error.message || 'An error occurred'
  
  // Remove sensitive patterns
  const sanitized = message
    .replace(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g, '[email]')
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[ip]')
    .replace(/\/[\w/]+\/([\w-]+)/g, '/[path]/[resource]')
    .replace(/at\s+.*:\d+:\d+/g, '[stack trace removed]')
  
  return new Error(sanitized)
}
```

### 4. **Missing Rate Limiting** (MEDIUM PRIORITY)
No client-side rate limiting to prevent abuse.

**Risk**: Potential DoS attacks or API abuse.

**Recommendation**:
```typescript
class RateLimiter {
  private requests: Map<string, number[]> = new Map()
  
  constructor(
    private maxRequests: number,
    private windowMs: number
  ) {}
  
  canMakeRequest(endpoint: string): boolean {
    const now = Date.now()
    const requests = this.requests.get(endpoint) || []
    const recentRequests = requests.filter(time => now - time < this.windowMs)
    
    if (recentRequests.length >= this.maxRequests) {
      return false
    }
    
    recentRequests.push(now)
    this.requests.set(endpoint, recentRequests)
    return true
  }
}
```

### 5. **No Authentication State Verification** (LOW PRIORITY)
No method to verify if the user is authenticated before making requests.

**Risk**: Unnecessary failed requests and poor user experience.

**Recommendation**:
```typescript
// Add auth verification method
public async isAuthenticated(): Promise<boolean> {
  try {
    const result = await this.ok()
    return result.ok
  } catch {
    return false
  }
}
```

## Security Best Practices

### For Library Users

1. **Always use HTTPS** endpoints in production
2. **Implement CSRF protection** on the server side
3. **Validate all user inputs** before passing to the client
4. **Use Content Security Policy** headers
5. **Implement proper CORS** configuration
6. **Monitor for suspicious activity**
7. **Keep the library updated**

### For Library Maintainers

1. **Security Reviews**: Conduct regular security audits
2. **Dependency Management**: Keep dependencies minimal and updated
3. **Security Testing**: Add security-focused tests
4. **Documentation**: Keep security documentation updated
5. **Vulnerability Disclosure**: Provide a clear process for reporting security issues

## Secure Configuration Example

```typescript
import { AppClient } from '@repo/app-client'

// Secure configuration
const client = new AppClient({
  baseUrl: 'https://api.production.example.com',
  retries: 3,
  backoffMs: 1000,
  maxBackoffMs: 30000,
  headers: {
    'X-Requested-With': 'XMLHttpRequest', // CSRF protection
    'X-Client-Version': '1.0.0',
  }
})

// Wrap in try-catch for proper error handling
async function secureRequest() {
  try {
    const data = await client.encrypt('sensitive data')
    return data
  } catch (error) {
    // Log error securely without exposing details
    console.error('Encryption failed')
    throw new Error('Operation failed')
  }
}
```

## Reporting Security Issues

If you discover a security vulnerability, please report it to the security team. Do not create public GitHub issues for security vulnerabilities.

## Additional Resources

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [OWASP CSRF Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- [Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP)