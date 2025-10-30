import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getApiUrl } from '@/lib/api-config'
import type {
  AnonymizeRequest,
  AnonymizeResponse,
  DocumentSubmitRequest,
  DocumentSubmitResponse,
  ExtractMetadataResponse,
  MetadataOptionsResponse,
} from '@/lib/types/api'

// Re-export types for convenience
export type {
  AnonymizeRequest,
  AnonymizeResponse,
  DocumentSubmitRequest,
  DocumentSubmitResponse,
  ExtractMetadataResponse,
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

export const ingestQueryKeys = {
  metadataOptions: ['metadata-options'] as const,
} as const

// ============================================================================
// HOOKS
// ============================================================================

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
 * Hook to fetch metadata options for ingest form
 */
export function useIngestMetadataOptions() {
  return useQuery<MetadataOptionsResponse, Error>({
    queryKey: ingestQueryKeys.metadataOptions,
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

// ============================================================================
// UTILITY HOOKS
// ============================================================================

/**
 * Hook to get formatted metadata options for the ingest form
 */
export function useIngestFormOptions() {
  const { data, isLoading, error } = useIngestMetadataOptions()

  return {
    options: data?.success ? {
      client_categories: data.options.client_category || [],
      study_types: data.options.study_type || [],
      research_methodologies: data.options.methodology || [],
      consumer_segments: data.options.consumer_segment || [],
      miscellaneous_tags: data.options.misc_tag || [],
      study_regions: data.options.study_regions || []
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
 * Hook for complete document processing workflow
 */
export function useDocumentProcessing() {
  const extractMetadata = useExtractMetadata()
  const anonymizeContent = useAnonymizeContent()
  const submitDocument = useSubmitDocument()

  const processDocument = async (file: File, metadata: any) => {
    try {
      // Step 1: Extract metadata
      const extractResult = await extractMetadata.mutateAsync({ file })
      
      // Step 2: Anonymize content
      const anonymizeResult = await anonymizeContent.mutateAsync({
        content: extractResult.combined_text,
        client_category: metadata.client_category,
        jargons: metadata.jargons || [],
        document_description: metadata.document_description,
      })

      // Step 3: Submit document
      const submitResult = await submitDocument.mutateAsync({
        file_name: file.name,
        file_type: extractResult.file_type,
        file_size: file.size,
        processing_method: extractResult.processing_method,
        anonymized_title: metadata.title,
        year_of_study: metadata.year,
        study_region: metadata.region,
        client_categories: metadata.client_categories || [],
        study_types: metadata.study_types || [],
        research_methodologies: metadata.research_methodologies || [],
        consumer_segments: metadata.consumer_segments || [],
        miscellaneous_tags: metadata.miscellaneous_tags || [],
        anonymized_text: anonymizeResult.anonymized_content,
        document_description: metadata.document_description,
        jargons: metadata.jargons || [],
      })

      return {
        success: true,
        extractResult,
        anonymizeResult,
        submitResult,
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }

  return {
    processDocument,
    isLoading: extractMetadata.isPending || anonymizeContent.isPending || submitDocument.isPending,
    error: extractMetadata.error || anonymizeContent.error || submitDocument.error,
  }
}


