import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getApiUrl } from '@/lib/api-config'
import { authorizedFetch } from '@/lib/authorized-fetch'
import { handleApiResponse } from '@/lib/utils/api-helpers'
import type {
  AnonymizeRequest,
  AnonymizeResponse,
  CreateMetadataOptionRequest,
  DocumentSearchRequest,
  DocumentSearchResponse,
  DocumentSubmitRequest,
  DocumentSubmitResponse,
  ExtractMetadataRequest,
  ExtractMetadataResponse,
  GenerateDescriptionRequest,
  GenerateDescriptionResponse,
  HealthResponse,
  MetadataOptionResponse,
  MetadataOptionsResponse,
  UpdateMetadataOptionRequest,
  ConversationWithMessages,
  ConversationsResponse,
  ConversationResponse,
  CreateConversationRequest,
  UpdateConversationRequest,
  CreateMessageRequest,
  MessageResponse,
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
  ExtractMetadataRequest,
  ExtractMetadataResponse,
  GenerateDescriptionRequest,
  GenerateDescriptionResponse,
  HealthResponse,
  MetadataOptionResponse,
  MetadataOptionsResponse,
  UpdateMetadataOptionRequest,
  ConversationWithMessages,
  ConversationsResponse,
  ConversationResponse,
  CreateConversationRequest,
  UpdateConversationRequest,
  CreateMessageRequest,
  MessageResponse,
}

// Re-export additional types from centralized location
export type {
  DocumentSearchResult,
  MetadataOption,
  Conversation,
  Message,
} from '@/lib/types/api'

// ============================================================================
// QUERY KEYS
// ============================================================================

export const queryKeys = {
  metadataOptions: ['metadata-options'] as const,
  metadataOptionsByCategory: (category: string) => ['metadata-options', category] as const,
  health: ['health'] as const,
  search: ['search'] as const,
  users: ['admin', 'users'] as const,
  usersWithSearch: (searchQuery: string) => ['admin', 'users', searchQuery] as const,
  documents: ['documents'] as const,
  conversations: ['conversations'] as const,
  conversation: (id: string) => ['conversations', id] as const,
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
      const response = await authorizedFetch(getApiUrl('searchDocuments'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      })

      return handleApiResponse<DocumentSearchResponse>(response, 'Search failed')
    },
  })
}

/**
 * Hook to submit a document for processing
 */
export function useSubmitDocument() {
  return useMutation<DocumentSubmitResponse, Error, DocumentSubmitRequest>({
    mutationFn: async (request) => {
      const response = await authorizedFetch(getApiUrl('submitDocument'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      })

      return handleApiResponse<DocumentSubmitResponse>(response, 'Document submission failed')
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

      const response = await authorizedFetch(getApiUrl('extractMetadata'), {
        method: 'POST',
        body: formData,
      })

      return handleApiResponse<ExtractMetadataResponse>(response, 'Metadata extraction failed')
    },
  })
}

/**
 * Hook to generate document description
 */
export function useGenerateDescription() {
  return useMutation<GenerateDescriptionResponse, Error, GenerateDescriptionRequest>({
    mutationFn: async ({ file }) => {
      const formData = new FormData()
      formData.append('file', file)

      const response = await authorizedFetch(getApiUrl('generateDescription'), {
        method: 'POST',
        body: formData,
      })

      return handleApiResponse<GenerateDescriptionResponse>(response, 'Description generation failed')
    },
  })
}

/**
 * Hook to anonymize content
 */
export function useAnonymizeContent() {
  return useMutation<AnonymizeResponse, Error, AnonymizeRequest>({
    mutationFn: async (request) => {
      const response = await authorizedFetch(getApiUrl('anonymize'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      })

      return handleApiResponse<AnonymizeResponse>(response, 'Anonymization failed')
    },
  })
}

/**
 * Alias for useAnonymizeContent for backward compatibility
 */
export const useAnonymize = useAnonymizeContent

/**
 * Hook to fetch all metadata options
 */
export function useMetadataOptions() {
  return useQuery<MetadataOptionsResponse, Error>({
    queryKey: queryKeys.metadataOptions,
    queryFn: async () => {
      const response = await authorizedFetch(getApiUrl('metadataOptions'))
      return handleApiResponse<MetadataOptionsResponse>(response, 'Failed to fetch metadata options')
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
      const response = await authorizedFetch(`${getApiUrl('metadataOptions')}/${category}`)
      return handleApiResponse<{ success: boolean; category: string; options: string[]; errors?: string[] }>(
        response,
        `Failed to fetch metadata options for category ${category}`
      )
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
      const response = await authorizedFetch(getApiUrl('metadataOptions'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      })

      return handleApiResponse<MetadataOptionResponse>(response, 'Failed to create metadata option')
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
      const response = await authorizedFetch(`${getApiUrl('metadataOptions')}/${optionId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      })

      return handleApiResponse<MetadataOptionResponse>(response, 'Failed to update metadata option')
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
      const response = await authorizedFetch(`${getApiUrl('metadataOptions')}/${optionId}`, {
        method: 'DELETE',
      })

      return handleApiResponse<MetadataOptionResponse>(response, 'Failed to delete metadata option')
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
      // Health check is typically a public endpoint, so we use regular fetch
      const response = await fetch(getApiUrl('health'))
      return handleApiResponse<HealthResponse>(response, 'Health check failed')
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
      const response = await authorizedFetch(getApiUrl('allDocuments'))
      return handleApiResponse<{ success: boolean; documents: any[]; total: number }>(
        response,
        'Failed to fetch documents'
      )
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
    gcTime: 5 * 60 * 1000, // 5 minutes
  })
}

// ============================================================================
// ADMIN HOOKS
// ============================================================================

export interface User {
  id: string
  name: string | null
  email: string
  emailVerified: boolean
  image: string | null
  createdAt: Date
  updatedAt: Date
  role?: string | string[]
  accountStatus?: string | null
}

export interface UsersResponse {
  data?: {
    users?: User[]
  }
  users?: User[]
}

export interface CreateUserRequest {
  email: string
  password: string
  name: string
  role: "user" | "admin" | ("user" | "admin")[]
  data?: {
    accountStatus?: string
  }
}

export interface UpdateUserRequest {
  userId: string
  name?: string
  email?: string
  accountStatus?: string
}

export interface UpdateUserRoleRequest {
  userId: string
  role: string
}

export interface UpdateUserStatusRequest {
  userId: string
  status: string
}

export interface UpdateUserResponse {
  success: boolean
  user?: User
  error?: string
}

/**
 * Hook to fetch users with optional search
 */
export function useUsers(searchQuery?: string) {
  return useQuery<UsersResponse, Error>({
    queryKey: searchQuery ? queryKeys.usersWithSearch(searchQuery) : queryKeys.users,
    queryFn: async () => {
      // Use Better Auth admin client for listing users
      const { authClient } = await import('@/lib/auth-client')
      const response = await authClient.admin.listUsers({
        query: {
          searchValue: searchQuery || undefined,
          searchField: "email" as const,
          searchOperator: "contains" as const,
          limit: 100,
          sortBy: "createdAt",
          sortDirection: "desc" as const,
        },
      })
      return response as UsersResponse
    },
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 2 * 60 * 1000, // 2 minutes
  })
}

/**
 * Hook to create a new user
 */
export function useCreateUser() {
  const queryClient = useQueryClient()

  return useMutation<any, Error, CreateUserRequest>({
    mutationFn: async (request) => {
      const { authClient } = await import('@/lib/auth-client')
      const response = await authClient.admin.createUser(request)
      
      if (response?.data) {
        return response.data
      }
      throw new Error('Failed to create user')
    },
    onSuccess: () => {
      // Invalidate users queries to refetch
      queryClient.invalidateQueries({ queryKey: queryKeys.users })
    },
  })
}

/**
 * Hook to update user information
 */
export function useUpdateUser() {
  const queryClient = useQueryClient()

  return useMutation<UpdateUserResponse, Error, UpdateUserRequest>({
    mutationFn: async (request) => {
      const response = await authorizedFetch('/api/admin/update-user', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      })

      return handleApiResponse<UpdateUserResponse>(response, 'Failed to update user')
    },
    onSuccess: () => {
      // Invalidate users queries to refetch
      queryClient.invalidateQueries({ queryKey: queryKeys.users })
    },
  })
}

/**
 * Hook to update user role
 */
export function useUpdateUserRole() {
  const queryClient = useQueryClient()

  return useMutation<UpdateUserResponse, Error, UpdateUserRoleRequest>({
    mutationFn: async (request) => {
      const response = await authorizedFetch('/api/admin/update-user-role', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      })

      return handleApiResponse<UpdateUserResponse>(response, 'Failed to update user role')
    },
    onSuccess: () => {
      // Invalidate users queries to refetch
      queryClient.invalidateQueries({ queryKey: queryKeys.users })
    },
  })
}

/**
 * Hook to update user status
 */
export function useUpdateUserStatus() {
  const queryClient = useQueryClient()

  return useMutation<UpdateUserResponse, Error, UpdateUserStatusRequest>({
    mutationFn: async (request) => {
      const response = await authorizedFetch('/api/admin/update-user-status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: request.userId,
          status: request.status,
        }),
      })

      return handleApiResponse<UpdateUserResponse>(response, 'Failed to update user status')
    },
    onSuccess: () => {
      // Invalidate users queries to refetch
      queryClient.invalidateQueries({ queryKey: queryKeys.users })
    },
  })
}

/**
 * Hook to delete a user
 */
export function useDeleteUser() {
  const queryClient = useQueryClient()

  return useMutation<any, Error, string>({
    mutationFn: async (userId) => {
      const { authClient } = await import('@/lib/auth-client')
      const response = await authClient.admin.removeUser({ userId })
      
      // Return the response as-is, Better Auth handles the response structure
      return response as any
    },
    onSuccess: () => {
      // Invalidate users queries to refetch
      queryClient.invalidateQueries({ queryKey: queryKeys.users })
    },
  })
}

/**
 * Hook to update user password
 */
export function useUpdateUserPassword() {
  return useMutation<void, Error, { userId: string; newPassword: string }>({
    mutationFn: async ({ userId, newPassword }) => {
      const { authClient } = await import('@/lib/auth-client')
      await authClient.admin.setUserPassword({
        userId,
        newPassword,
      })
    },
  })
}

// ============================================================================
// DOCUMENT MANAGEMENT HOOKS
// ============================================================================

export interface Document {
  id: string
  file_name: string
  file_type: string | null
  file_size: number | null
  anonymized_title: string | null
  status: string
  created_at: string
  updated_at: string
  year_of_study: string | null
  study_region: string | null
  company_name: string | null
  client_categories: string[]
  study_types: string[]
  research_methodologies: string[]
  consumer_segments: string[]
  miscellaneous_tags: string[]
  document_description: string | null
  total_chunks: number
  created_by: string | null
  creator_name: string | null
  creator_email: string | null
}

export interface DocumentsResponse {
  success: boolean
  documents: Document[]
  total: number
}

export interface UpdateDocumentRequest {
  documentId: string
  anonymized_title?: string | null
  year_of_study?: string | null
  study_region?: string | null
  company_name?: string | null
  client_categories?: string[]
  study_types?: string[]
  research_methodologies?: string[]
  consumer_segments?: string[]
  miscellaneous_tags?: string[]
  document_description?: string | null
}

export interface UpdateDocumentResponse {
  success: boolean
  document: Document
}

/**
 * Hook to fetch all documents
 */
export function useDocuments() {
  return useQuery<DocumentsResponse, Error>({
    queryKey: queryKeys.documents,
    queryFn: async () => {
      // Use regular fetch for Next.js API routes (cookies are sent automatically)
      const response = await fetch('/api/documents', {
        credentials: 'include',
      })
      return handleApiResponse<DocumentsResponse>(response, 'Failed to fetch documents')
    },
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 2 * 60 * 1000, // 2 minutes
  })
}

/**
 * Hook to update document metadata
 */
export function useUpdateDocument() {
  const queryClient = useQueryClient()

  return useMutation<UpdateDocumentResponse, Error, UpdateDocumentRequest>({
    mutationFn: async (request) => {
      const { documentId, ...updateData } = request
      // Use regular fetch for Next.js API routes (cookies are sent automatically)
      const response = await fetch(`/api/documents/${documentId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(updateData),
      })

      return handleApiResponse<UpdateDocumentResponse>(response, 'Failed to update document')
    },
    onSuccess: () => {
      // Invalidate documents queries to refetch
      queryClient.invalidateQueries({ queryKey: queryKeys.documents })
    },
  })
}

/**
 * Hook to delete a document
 */
export function useDeleteDocument() {
  const queryClient = useQueryClient()

  return useMutation<{ success: boolean; message: string }, Error, string>({
    mutationFn: async (documentId) => {
      // Use regular fetch for Next.js API routes (cookies are sent automatically)
      const response = await fetch(`/api/documents/${documentId}`, {
        method: 'DELETE',
        credentials: 'include',
      })

      return handleApiResponse<{ success: boolean; message: string }>(response, 'Failed to delete document')
    },
    onSuccess: () => {
      // Invalidate documents queries to refetch
      queryClient.invalidateQueries({ queryKey: queryKeys.documents })
    },
  })
}

// ============================================================================
// CONVERSATION HOOKS
// ============================================================================

/**
 * Hook to fetch all conversations for the current user
 */
export function useConversations() {
  return useQuery<ConversationsResponse, Error>({
    queryKey: queryKeys.conversations,
    queryFn: async () => {
      const response = await fetch('/api/conversations', {
        credentials: 'include',
      })
      return handleApiResponse<ConversationsResponse>(response, 'Failed to fetch conversations')
    },
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 2 * 60 * 1000, // 2 minutes
  })
}

/**
 * Hook to fetch a single conversation with its messages
 */
export function useConversation(conversationId: string | null) {
  return useQuery<ConversationResponse, Error>({
    queryKey: queryKeys.conversation(conversationId || ''),
    queryFn: async () => {
      if (!conversationId) throw new Error('Conversation ID is required')
      const response = await fetch(`/api/conversations/${conversationId}`, {
        credentials: 'include',
      })
      return handleApiResponse<ConversationResponse>(response, 'Failed to fetch conversation')
    },
    enabled: !!conversationId,
    staleTime: 30 * 1000, // 30 seconds - increased to prevent aggressive refetching
    gcTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: false, // Prevent refetch on window focus during active chat
  })
}

/**
 * Hook to create a new conversation
 */
export function useCreateConversation() {
  const queryClient = useQueryClient()

  return useMutation<ConversationResponse, Error, CreateConversationRequest>({
    mutationFn: async (request) => {
      const response = await fetch('/api/conversations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(request),
      })
      return handleApiResponse<ConversationResponse>(response, 'Failed to create conversation')
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.conversations })
    },
  })
}

/**
 * Hook to update a conversation
 */
export function useUpdateConversation() {
  const queryClient = useQueryClient()

  return useMutation<ConversationResponse, Error, UpdateConversationRequest>({
    mutationFn: async ({ conversationId, ...data }) => {
      const response = await fetch(`/api/conversations/${conversationId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(data),
      })
      return handleApiResponse<ConversationResponse>(response, 'Failed to update conversation')
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.conversations })
      queryClient.invalidateQueries({ queryKey: queryKeys.conversation(variables.conversationId) })
    },
  })
}

/**
 * Hook to delete a conversation
 */
export function useDeleteConversation() {
  const queryClient = useQueryClient()

  return useMutation<{ success: boolean }, Error, string>({
    mutationFn: async (conversationId) => {
      const response = await fetch(`/api/conversations/${conversationId}`, {
        method: 'DELETE',
        credentials: 'include',
      })
      return handleApiResponse<{ success: boolean }>(response, 'Failed to delete conversation')
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.conversations })
    },
  })
}

/**
 * Hook to create a message in a conversation
 */
export function useCreateMessage() {
  const queryClient = useQueryClient()

  return useMutation<MessageResponse, Error, CreateMessageRequest>({
    mutationFn: async ({ conversationId, ...data }) => {
      const response = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(data),
      })
      return handleApiResponse<MessageResponse>(response, 'Failed to create message')
    },
    onSuccess: (_, variables) => {
      // Invalidate both conversations list and specific conversation
      queryClient.invalidateQueries({ queryKey: queryKeys.conversations })
      queryClient.invalidateQueries({ queryKey: queryKeys.conversation(variables.conversationId) })
    },
  })
}


