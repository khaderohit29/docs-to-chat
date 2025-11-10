/**
 * API Configuration
 * 
 * Centralizes API endpoint configuration for the application.
 * Update NEXT_PUBLIC_API_URL in .env.local to change the backend URL.
 */

export const API_CONFIG = {
  baseUrl: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000',
  endpoints: {
    // Search and Chat
    searchDocuments: '/search-documents',
    allDocuments: '/documents',
    
    // Document Processing
    submitDocument: '/submit-document',
    extractMetadata: '/extract-metadata',
    generateDescription: '/generate-description',
    anonymize: '/anonymize',
    
    // Metadata Management
    metadataOptions: '/metadata-options',
    
    // Health Check
    health: '/health',
  },
  defaultSearchLimit: 10,
  maxSearchLimit: 100,
}

// Export base URL for convenience
export const API_BASE_URL = API_CONFIG.baseUrl

/**
 * Get the full URL for an API endpoint
 */
export function getApiUrl(endpoint: keyof typeof API_CONFIG.endpoints): string {
  return `${API_CONFIG.baseUrl}${API_CONFIG.endpoints[endpoint]}`
}

/**
 * Check if the API is configured
 */
export function isApiConfigured(): boolean {
  return !!API_CONFIG.baseUrl && API_CONFIG.baseUrl !== 'http://localhost:8000'
}

