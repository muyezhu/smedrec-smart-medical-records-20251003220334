import type { ClientOptions, RequestOptions } from './types'

const DEFAULT_HEADERS: Record<string, string> = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
}

export class BaseResource {
        readonly options: ClientOptions
        private readonly baseUrl: URL

        constructor(options: ClientOptions) {
                if (!options.baseUrl) {
                        throw new Error('A baseUrl option must be provided to AppClient.')
                }

                this.baseUrl = new URL(options.baseUrl)

                if (
                        this.baseUrl.protocol !== 'https:' &&
                        !BaseResource.isLocalhostHostname(this.baseUrl.hostname)
                ) {
                        throw new Error(
                                `Insecure protocol detected for baseUrl: ${options.baseUrl}. ` +
                                        'Use HTTPS in production or a localhost-style hostname for development.'
                        )
                }

                this.options = {
                        ...options,
                        headers: {
                                ...DEFAULT_HEADERS,
                                ...options.headers,
                        },
                }
        }

        private static isLocalhostHostname(hostname: string): boolean {
                return (
                        hostname === 'localhost' ||
                        hostname === '127.0.0.1' ||
                        hostname === '0.0.0.0' ||
                        hostname === '[::1]' ||
                        hostname.endsWith('.local')
                )
        }

        private assertSameOrigin(url: URL): void {
                if (url.origin !== this.baseUrl.origin) {
                        throw new Error(
                                `Cross-origin request blocked. Expected origin ${this.baseUrl.origin} but received ${url.origin}.`
                        )
                }
        }

	/**
	 * Makes an HTTP request to the API with retries and exponential backoff
	 * @param path - The API endpoint path
	 * @param options - Optional request configuration
	 * @returns Promise containing the response data
	 */
	public async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
		let lastError: Error | null = null
                const { retries = 3, backoffMs = 100, maxBackoffMs = 1000 } = this.options

                let delay = backoffMs

                for (let attempt = 0; attempt <= retries; attempt++) {
                        try {
                                const resolvedUrl = new URL(path, this.baseUrl)
                                this.assertSameOrigin(resolvedUrl)

                                const mergedHeaders: Record<string, string> = {
                                        ...(this.options.headers ?? DEFAULT_HEADERS),
                                        ...options.headers,
                                }

                                const body =
                                        options.body instanceof FormData
                                                ? options.body
                                                : options.body !== undefined
                                                  ? JSON.stringify(options.body)
                                                  : undefined

                                if (body instanceof FormData) {
                                        delete mergedHeaders['Content-Type']
                                }

                                const response = await fetch(resolvedUrl.toString(), {
                                        ...options,
                                        headers: mergedHeaders,
                                        body,
                                        credentials: options.credentials ?? 'include',
                                })

				if (!response.ok) {
					const errorBody = await response.text()
					let errorMessage = `HTTP error! status: ${response.status}`
					try {
						const errorJson = JSON.parse(errorBody)
						errorMessage += ` - ${JSON.stringify(errorJson)}`
					} catch {
						if (errorBody) {
							errorMessage += ` - ${errorBody}`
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
