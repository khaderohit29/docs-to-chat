// ============================================================================
// TANSTACK QUERY HOOKS INDEX
// ============================================================================

// Re-export all API hooks (main hooks)
export * from './api'

// Note: All hooks are now centralized in ./api.ts
// The following hooks are available:
// - useSearchDocuments
// - useSubmitDocument
// - useExtractMetadata
// - useGenerateDescription
// - useAnonymizeContent (also exported as useAnonymize for backward compatibility)
// - useMetadataOptions
// - useCreateMetadataOption
// - useDeleteMetadataOption
// - useFilterOptions
// - useGetAllDocuments
// - useDocuments
// - useUpdateDocument
// - useDeleteDocument
// - useConversations
// - useConversation
// - useCreateConversation
// - useUpdateConversation
// - useDeleteConversation
// - useCreateMessage
// - useUsers
// - useCreateUser
// - useUpdateUser
// - useUpdateUserRole
// - useUpdateUserStatus
// - useDeleteUser
// - useUpdateUserPassword

// ============================================================================
// QUERY CLIENT CONFIGURATION
// ============================================================================

import { QueryClient } from '@tanstack/react-query'

export const queryClientConfig = {
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 10 * 60 * 1000, // 10 minutes
      retry: (failureCount: number, error: unknown) => {
        // Don't retry on 4xx errors
        if (error && typeof error === 'object' && 'status' in error && typeof error.status === 'number' && error.status >= 400 && error.status < 500) {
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
  search: (query: string, filters: Record<string, unknown>) => ['search', query, filters] as const,
} as const


