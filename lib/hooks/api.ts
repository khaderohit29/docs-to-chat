import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getApiUrl } from '@/lib/api-config'
import type {
  AnonymizeRequest,
  AnonymizeResponse,
  CreateMetadataOptionRequest,
  DocumentSearchRequest,
  DocumentSearchResponse,
  DocumentSubmitRequest,
  DocumentSubmitResponse,
  ExtractMetadataResponse,
  HealthResponse,
  MetadataOptionResponse,
  MetadataOptionsResponse,
  UpdateMetadataOptionRequest,
} from '@/lib/types/api'

// Re-export all imported types for convenience
export type {
  AnonymizeRequest,
  AnonymizeResponse,
  CreateMetadataOptionRequest,
  DocumentSearchRequest,
  DocumentSearchResponse,
  DocumentSubmitRequest,
  DocumentSubmitResponse,
  ExtractMetadataResponse,
  HealthResponse,
  MetadataOptionResponse,
  MetadataOptionsResponse,
  UpdateMetadataOptionRequest,
}

// Re-export additional types from centralized location
export type {
  DocumentSearchResult,
  MetadataOption,
} from '@/lib/types/api'

// ============================================================================
// FILE UPLOAD TYPES
// ============================================================================

export interface ExtractMetadataRequest {
  file: File
}

// ============================================================================
// QUERY KEYS
// ============================================================================

export const queryKeys = {
  metadataOptions: ['metadata-options'] as const,
  metadataOptionsByCategory: (category: string) => ['metadata-options', category] as const,
  health: ['health'] as const,
  search: ['search'] as const,
} as const

// ============================================================================
// HOOKS
// ============================================================================

/**
 * Hook to search documents using the backend API
 */
export function useSearchDocuments() {
  return useMutation<DocumentSearchResponse, Error, DocumentSearchRequest>({
    mutationFn: async (request) => {
      const response = await fetch(getApiUrl('searchDocuments'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      })

      if (!response.ok) {
        const errorText = await response.text().catch(() => response.statusText)
        throw new Error(`Search failed: ${errorText}`)
      }

      return response.json()
    },
  })
}

/**
 * Hook to submit a document for processing
 */
export function useSubmitDocument() {
  return useMutation<DocumentSubmitResponse, Error, DocumentSubmitRequest>({
    mutationFn: async (request) => {
      const response = await fetch(getApiUrl('submitDocument'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      })

      if (!response.ok) {
        const errorText = await response.text().catch(() => response.statusText)
        throw new Error(`Document submission failed: ${errorText}`)
      }

      return response.json()
    },
  })
}

/**
 * Hook to extract metadata from a file
 */
export function useExtractMetadata() {
  return useMutation<ExtractMetadataResponse, Error, ExtractMetadataRequest>({
    mutationFn: async ({ file }) => {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch(getApiUrl('extractMetadata'), {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        const errorText = await response.text().catch(() => response.statusText)
        throw new Error(`Metadata extraction failed: ${errorText}`)
      }

      return response.json()
    },
  })
}

/**
 * Hook to anonymize content
 */
export function useAnonymizeContent() {
  return useMutation<AnonymizeResponse, Error, AnonymizeRequest>({
    mutationFn: async (request) => {
      const response = await fetch(getApiUrl('anonymize'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      })

      if (!response.ok) {
        const errorText = await response.text().catch(() => response.statusText)
        throw new Error(`Anonymization failed: ${errorText}`)
      }

      return response.json()
    },
  })
}

/**
 * Hook to fetch all metadata options
 */
export function useMetadataOptions() {
  return useQuery<MetadataOptionsResponse, Error>({
    queryKey: queryKeys.metadataOptions,
    queryFn: async () => {
      const response = await fetch(getApiUrl('metadataOptions'))

      if (!response.ok) {
        const errorText = await response.text().catch(() => response.statusText)
        throw new Error(`Failed to fetch metadata options: ${errorText}`)
      }

      return response.json()
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  })
}

/**
 * Hook to fetch metadata options by category
 */
export function useMetadataOptionsByCategory(category: string) {
  return useQuery<{ success: boolean; category: string; options: string[]; errors?: string[] }, Error>({
    queryKey: queryKeys.metadataOptionsByCategory(category),
    queryFn: async () => {
      const response = await fetch(`${getApiUrl('metadataOptions')}/${category}`)

      if (!response.ok) {
        const errorText = await response.text().catch(() => response.statusText)
        throw new Error(`Failed to fetch metadata options for category ${category}: ${errorText}`)
      }

      return response.json()
    },
    enabled: !!category,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  })
}

/**
 * Hook to create a new metadata option
 */
export function useCreateMetadataOption() {
  const queryClient = useQueryClient()

  return useMutation<MetadataOptionResponse, Error, CreateMetadataOptionRequest>({
    mutationFn: async (request) => {
      const response = await fetch(getApiUrl('metadataOptions'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      })

      if (!response.ok) {
        const errorText = await response.text().catch(() => response.statusText)
        throw new Error(`Failed to create metadata option: ${errorText}`)
      }

      return response.json()
    },
    onSuccess: () => {
      // Invalidate metadata options queries to refetch
      queryClient.invalidateQueries({ queryKey: queryKeys.metadataOptions })
    },
  })
}

/**
 * Hook to update a metadata option
 */
export function useUpdateMetadataOption(optionId: string) {
  const queryClient = useQueryClient()

  return useMutation<MetadataOptionResponse, Error, UpdateMetadataOptionRequest>({
    mutationFn: async (request) => {
      const response = await fetch(`${getApiUrl('metadataOptions')}/${optionId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      })

      if (!response.ok) {
        const errorText = await response.text().catch(() => response.statusText)
        throw new Error(`Failed to update metadata option: ${errorText}`)
      }

      return response.json()
    },
    onSuccess: () => {
      // Invalidate metadata options queries to refetch
      queryClient.invalidateQueries({ queryKey: queryKeys.metadataOptions })
    },
  })
}

/**
 * Hook to delete a metadata option
 */
export function useDeleteMetadataOption() {
  const queryClient = useQueryClient()

  return useMutation<MetadataOptionResponse, Error, string>({
    mutationFn: async (optionId) => {
      const response = await fetch(`${getApiUrl('metadataOptions')}/${optionId}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        const errorText = await response.text().catch(() => response.statusText)
        throw new Error(`Failed to delete metadata option: ${errorText}`)
      }

      return response.json()
    },
    onSuccess: () => {
      // Invalidate metadata options queries to refetch
      queryClient.invalidateQueries({ queryKey: queryKeys.metadataOptions })
    },
  })
}

/**
 * Hook to check API health
 */
export function useHealthCheck() {
  return useQuery<HealthResponse, Error>({
    queryKey: queryKeys.health,
    queryFn: async () => {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/health`)

      if (!response.ok) {
        const errorText = await response.text().catch(() => response.statusText)
        throw new Error(`Health check failed: ${errorText}`)
      }

      return response.json()
    },
    refetchInterval: 30 * 1000, // Check every 30 seconds
    staleTime: 10 * 1000, // 10 seconds
  })
}

// ============================================================================
// UTILITY HOOKS
// ============================================================================

/**
 * Hook to get formatted metadata options for the filter UI
 */
export function useFilterOptions() {
  const { data, isLoading, error } = useMetadataOptions()

  return {
    options: data?.success ? {
      client_categories: data.options.client_category?.map(opt => opt.value) || [],
      study_types: data.options.study_type?.map(opt => opt.value) || [],
      research_methodologies: data.options.methodology?.map(opt => opt.value) || [],
      consumer_segments: data.options.consumer_segment?.map(opt => opt.value) || [],
      miscellaneous_tags: data.options.misc_tag?.map(opt => opt.value) || [],
      study_regions: data.options.study_regions?.map((region: any) => 
        typeof region === 'string' ? region : region.value
      ) || []
    } : {
      client_categories: [],
      study_types: [],
      research_methodologies: [],
      consumer_segments: [],
      miscellaneous_tags: [],
      study_regions: []
    },
    isLoading,
    error,
  }
}

/**
 * Hook to search with filters (convenience wrapper)
 */
export function useSearchWithFilters() {
  const searchMutation = useSearchDocuments()

  const searchWithFilters = (query: string, filters: Partial<DocumentSearchRequest>, limit = 10) => {
    return searchMutation.mutateAsync({
      query,
      limit,
      ...filters,  // Spread filters directly into request
    })
  }

  return {
    searchWithFilters,
    isLoading: searchMutation.isPending,
    error: searchMutation.error,
    data: searchMutation.data,
  }
}

/**
 * Hook to fetch all documents (for filtering)
 */
export function useGetAllDocuments() {
  return useQuery<{ success: boolean; documents: any[]; total: number }, Error>({
    queryKey: ['all-documents'] as const,
    queryFn: async () => {
      const response = await fetch(getApiUrl('allDocuments'))

      if (!response.ok) {
        const errorText = await response.text().catch(() => response.statusText)
        throw new Error(`Failed to fetch documents: ${errorText}`)
      }

      return response.json()
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
    gcTime: 5 * 60 * 1000, // 5 minutes
  })
}


