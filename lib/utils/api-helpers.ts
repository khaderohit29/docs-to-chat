/**
 * API Helper Utilities
 * 
 * Shared utilities for API error handling and response processing
 */

/**
 * Extract error message from a failed response
 */
export async function getErrorMessage(response: Response): Promise<string> {
  try {
    const text = await response.text()
    return text || response.statusText
  } catch {
    return response.statusText || 'Unknown error'
  }
}

/**
 * Handle API response and throw error if not ok
 */
export async function handleApiResponse<T>(response: Response, errorMessage: string): Promise<T> {
  if (!response.ok) {
    const errorText = await getErrorMessage(response)
    throw new Error(`${errorMessage}: ${errorText}`)
  }
  return response.json()
}

