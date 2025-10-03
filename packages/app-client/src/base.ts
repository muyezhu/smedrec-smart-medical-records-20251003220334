import type { ClientOptions, RequestOptions } from './types'

export class BaseResource {
	readonly options: ClientOptions

	constructor(options: ClientOptions) {
		this.options = options
	}

	/**
	 * Makes an HTTP request to the API with retries and exponential backoff.
	 * @param path - The API endpoint path.
	 * @param options - Optional request configuration.
	 * @returns Promise containing the response data.
	 */
	public async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
		let lastError: Error | null = null
		const {
			baseUrl,
			retries = 3,
			backoffMs = 100,
			maxBackoffMs = 1000,
			headers: defaultHeaders = {
				Accept: 'application/json',
				'Content-Type': 'application/json',
			},
			csrfToken,
		} = this.options

		const requestHeaders: Record<string, string> = {
			...defaultHeaders,
			...options.headers,
		}

		// Add CSRF token to non-GET requests
		if (options.method && options.method.toUpperCase() !== 'GET' && csrfToken) {
			const token = typeof csrfToken === 'function' ? csrfToken() : csrfToken
			if (token) {
				requestHeaders['X-CSRF-Token'] = token
			}
		}

		let delay = backoffMs

		for (let attempt = 0; attempt <= retries; attempt++) {
			try {
				const response = await fetch(`${baseUrl.replace(/\/$/, '')}${path}`, {
					...options,
					headers: requestHeaders,
					body:
						options.body instanceof FormData
							? options.body
							: options.body
								? JSON.stringify(options.body)
								: undefined,
					credentials: 'include',
				})

				if (!response.ok) {
					const errorBody = await response.text()
					let errorMessage = `HTTP error! status: ${response.status}`

					// Avoid leaking server error details in production
					if (process.env.NODE_ENV !== 'production') {
						try {
							const errorJson = JSON.parse(errorBody)
							errorMessage += ` - ${JSON.stringify(errorJson)}`
						} catch {
							if (errorBody) {
								errorMessage += ` - ${errorBody}`
							}
						}
					}
					throw new Error(errorMessage)
				}

				if (options.stream) {
					return response as unknown as T
				}

				const data = await response.json()
				return data as T
			} catch (error) {
				lastError = error as Error

				if (attempt === retries) {
					break
				}

				await new Promise((resolve) => setTimeout(resolve, delay))
				delay = Math.min(delay * 2, maxBackoffMs)
			}
		}

		throw lastError || new Error('Request failed')
	}
}
