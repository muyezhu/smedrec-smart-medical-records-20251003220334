/**
 * Basic usage example for @repo/app-client
 * 
 * This example demonstrates how to use the AppClient for various operations
 */

import { AppClient } from '../src/index'

async function main() {
  // Initialize the client
  const client = new AppClient({
    baseUrl: 'https://api.example.com',
    retries: 3,
    backoffMs: 1000,
    maxBackoffMs: 10000,
    headers: {
      'X-Client-Version': '1.0.0',
    }
  })

  try {
    // 1. Check API health
    console.log('Checking API health...')
    const health = await client.ok()
    console.log('API Health:', health)

    // 2. Get API version
    console.log('\nGetting API version...')
    const version = await client.version()
    console.log('API Version:', version)

    // 3. Encrypt sensitive data
    console.log('\nEncrypting data...')
    const sensitiveData = 'my-secret-password-123'
    const encrypted = await client.encrypt(sensitiveData)
    console.log('Encrypted:', encrypted.ciphertext)

    // 4. Decrypt the data
    console.log('\nDecrypting data...')
    const decrypted = await client.decrypt(encrypted.ciphertext)
    console.log('Decrypted:', decrypted.plaintext)
    console.log('Match:', decrypted.plaintext === sensitiveData)

  } catch (error) {
    console.error('Error:', error)
    
    // Handle specific error cases
    if (error instanceof Error) {
      if (error.message.includes('401')) {
        console.error('Authentication failed. Please check your credentials.')
      } else if (error.message.includes('429')) {
        console.error('Rate limit exceeded. Please try again later.')
      } else if (error.message.includes('Network')) {
        console.error('Network error. Please check your connection.')
      }
    }
  }
}

// Run the example
main().catch(console.error)