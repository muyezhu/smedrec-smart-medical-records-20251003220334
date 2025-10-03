/**
 * Advanced usage example for @repo/app-client
 * 
 * This example demonstrates advanced features like custom requests,
 * error handling, and streaming
 */

import { AppClient, BaseResource } from '../src/index'

// Custom API client extending AppClient
class CustomApiClient extends AppClient {
  // Add custom methods for your specific API
  async getUser(userId: string) {
    return this.request(`/users/${userId}`)
  }

  async updateUser(userId: string, data: any) {
    return this.request(`/users/${userId}`, {
      method: 'PUT',
      body: data
    })
  }

  async uploadFile(file: File) {
    const formData = new FormData()
    formData.append('file', file)
    
    return this.request('/upload', {
      method: 'POST',
      body: formData,
      // FormData will be sent as-is without JSON stringification
    })
  }
}

async function advancedExample() {
  const client = new CustomApiClient({
    baseUrl: 'https://api.example.com',
    retries: 5,
    backoffMs: 500,
    maxBackoffMs: 5000,
    headers: {
      'X-API-Version': '2.0',
      'X-Client-Platform': 'node',
    }
  })

  // 1. Using abort signal for cancellation
  const controller = new AbortController()
  
  // Cancel request after 5 seconds
  const timeout = setTimeout(() => controller.abort(), 5000)
  
  try {
    const result = await client.request('/long-running-task', {
      signal: controller.signal
    })
    console.log('Task completed:', result)
  } catch (error) {
    if ((error as any).name === 'AbortError') {
      console.log('Request was cancelled')
    }
  } finally {
    clearTimeout(timeout)
  }

  // 2. Streaming response
  const streamResponse = await client.request('/stream/data', {
    stream: true
  }) as Response

  if (streamResponse.body) {
    const reader = streamResponse.body.getReader()
    const decoder = new TextDecoder()
    
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      
      const chunk = decoder.decode(value)
      console.log('Received chunk:', chunk)
    }
  }

  // 3. Batch operations with error handling
  const userIds = ['123', '456', '789']
  const results = await Promise.allSettled(
    userIds.map(id => client.getUser(id))
  )

  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      console.log(`User ${userIds[index]}:`, result.value)
    } else {
      console.error(`Failed to fetch user ${userIds[index]}:`, result.reason)
    }
  })

  // 4. Custom error handling with retry logic
  async function resilientRequest<T>(
    fn: () => Promise<T>,
    maxAttempts = 3
  ): Promise<T> {
    let lastError: Error
    
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await fn()
      } catch (error) {
        lastError = error as Error
        console.log(`Attempt ${attempt} failed:`, error)
        
        if (attempt < maxAttempts) {
          // Wait before retry with exponential backoff
          await new Promise(resolve => 
            setTimeout(resolve, Math.pow(2, attempt) * 1000)
          )
        }
      }
    }
    
    throw lastError!
  }

  // Use resilient request
  const data = await resilientRequest(
    () => client.encrypt('important-data'),
    5
  )
  console.log('Encrypted after retries:', data)
}

// Using BaseResource directly for custom implementations
async function baseResourceExample() {
  const resource = new BaseResource({
    baseUrl: 'https://custom-api.example.com',
    headers: {
      'Authorization': 'Bearer token-here',
      'Accept': 'application/json',
    }
  })

  // Custom GraphQL request
  const graphqlQuery = {
    query: `
      query GetUser($id: ID!) {
        user(id: $id) {
          id
          name
          email
        }
      }
    `,
    variables: { id: '123' }
  }

  const result = await resource.request('/graphql', {
    method: 'POST',
    body: graphqlQuery
  })

  console.log('GraphQL result:', result)
}

// Run examples
Promise.all([
  advancedExample(),
  baseResourceExample()
]).catch(console.error)