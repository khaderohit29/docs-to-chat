import { useMutation } from '@tanstack/react-query'
import { getApiUrl } from '@/lib/api-config'

export interface DocumentChunk {
  id: string
  document_id: string
  chunk_index: number
  chunk_text: string
  enriched_text: string
  similarity_score?: number
}

export interface DocumentSearchResult {
  id: string
  file_name: string
  anonymized_title?: string
  client_categories?: string[]
  study_types?: string[]
  year_of_study?: string
  study_region?: string
  similarity_score: number
  snippet: string
  created_at: string
  total_chunks?: number
  matching_chunks?: DocumentChunk[]
}

export interface DocumentSearchRequest {
  query: string
  limit?: number
  client_categories?: string[]
  study_types?: string[]
  year_of_study?: string | number
}

export interface DocumentSearchResponse {
  success: boolean
  results: DocumentSearchResult[]
  total: number
  ai_response?: string
  errors?: string[]
}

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

