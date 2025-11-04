// ============================================================================
// TANSTACK QUERY HOOKS INDEX
// ============================================================================

// Re-export all API hooks
export * from './api'

// Re-export ingest hooks, excluding conflicting ones
export {
  useExtractMetadata as useExtractMetadataIngest,
  useAnonymizeContent as useAnonymizeContentIngest,
  useSubmitDocument as useSubmitDocumentIngest,
} from './ingest'

// Re-export types for convenience
export type {
  DocumentSearchRequest,
  DocumentSearchResponse,
  DocumentSearchResult,
  MetadataOptionsResponse,
  MetadataOption,
  ExtractMetadataRequest,
  ExtractMetadataResponse,
  AnonymizeRequest,
  AnonymizeResponse,
  DocumentSubmitRequest,
  DocumentSubmitResponse,
  useSearchDocuments,
  useGetAllDocuments,
} from './api'

// ============================================================================
// QUERY CLIENT CONFIGURATION
// ============================================================================

import { QueryClient } from '@tanstack/react-query'

export const queryClientConfig = {
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 10 * 60 * 1000, // 10 minutes
      retry: (failureCount: number, error: any) => {
        // Don't retry on 4xx errors
        if (error?.status >= 400 && error?.status < 500) {
          return false
        }
        // Retry up to 3 times for other errors
        return failureCount < 3
      },
    },
    mutations: {
      retry: false, // Don't retry mutations by default
    },
  },
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Create a query client with default configuration
 */
export function createQueryClient() {
  return new QueryClient(queryClientConfig)
}

/**
 * Common query keys for cache invalidation
 */
export const QUERY_KEYS = {
  metadataOptions: ['metadata-options'] as const,
  health: ['health'] as const,
  search: (query: string, filters: any) => ['search', query, filters] as const,
} as const


