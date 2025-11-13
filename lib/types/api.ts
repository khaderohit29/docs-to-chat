/**
 * API Types
 * 
 * Centralized type definitions matching backend schemas.
 * Single source of truth for API request/response types.
 */

// ============================================================================
// COMMON TYPES
// ============================================================================

export interface JargonReplacement {
  jargon: string
  replacement: string
}

export interface MetadataOption {
  id: string
  value: string
  is_active: boolean
}

// ============================================================================
// DOCUMENT TYPES
// ============================================================================

export interface DocumentSearchResult {
  id: string
  file_name: string
  anonymized_title?: string
  client_categories?: string[]
  study_types?: string[]
  research_methodologies?: string[]
  consumer_segments?: string[]
  miscellaneous_tags?: string[]
  year_of_study?: string
  study_region?: string
  similarity_score: number
  snippet: string
  created_at: string
  matching_chunks?: number
}

export interface DocumentSearchRequest {
  query: string
  limit?: number
  offset?: number
  // Metadata filters
  client_categories?: string[]
  study_types?: string[]
  research_methodologies?: string[]
  consumer_segments?: string[]
  year_of_study?: string
  study_region?: string
  status?: string
  // Document ID filter for filtering by specific documents
  document_ids?: string[]
  // Force SQL mode for statistics queries
  force_sql_mode?: boolean
}

export interface DocumentSearchResponse {
  success: boolean
  results: DocumentSearchResult[]
  total: number
  ai_response?: string
  errors?: string[]
}

export interface DocumentSubmitRequest {
  file_name: string
  file_type: string
  file_size?: number
  processing_method: string
  anonymized_title?: string
  year_of_study?: string
  study_region?: string
  company_name?: string
  client_categories?: string[]
  study_types?: string[]
  research_methodologies?: string[]
  consumer_segments?: string[]
  miscellaneous_tags?: string[]
  anonymized_text: string
  document_description?: string
  jargons?: JargonReplacement[]
}

export interface DocumentSubmitResponse {
  success: boolean
  document_id?: string
  message: string
  errors?: string[]
}

// ============================================================================
// METADATA EXTRACTION TYPES
// ============================================================================

export interface PageInfo {
  page_number: number
  description: string
}

export interface ExtractMetadataRequest {
  file: File
}

export interface ExtractedMetadata {
  title?: string
  region?: string
  year?: string
  company_name?: string
  company_category?: string
  research_methodologies?: string[]
  study_types?: string[]
  consumer_segments?: string[]
  miscellaneous_tags?: string[]
}

export interface ExtractMetadataResponse {
  filename: string
  file_type: string
  processing_method: string
  use_gemini: boolean
  pages: PageInfo[]
  combined_text: string
  metadata: ExtractedMetadata
  errors?: string[]
  description_job_id?: string
}

// ============================================================================
// DESCRIPTION GENERATION TYPES
// ============================================================================

export interface GenerateDescriptionRequest {
  file: File
}

export interface GenerateDescriptionResponse {
  description: string
  success: boolean
  file_type?: string
  processing_method?: string
  use_gemini?: boolean
  warnings?: string[]
}

// ============================================================================
// ANONYMIZATION TYPES
// ============================================================================

export interface AnonymizeRequest {
  content: string
  client_category: string
  company_name?: string
  jargons?: JargonReplacement[]
  document_description?: string
}

export interface AnonymizeResponse {
  anonymized_content: string
  success: boolean
  errors?: string[]
}

// ============================================================================
// METADATA OPTIONS TYPES
// ============================================================================

export interface MetadataOptionsResponse {
  success: boolean
  options: {
    client_category?: MetadataOption[]
    consumer_segment?: MetadataOption[]
    methodology?: MetadataOption[]
    study_type?: MetadataOption[]
    misc_tag?: MetadataOption[]
    study_regions?: string[]
  }
  errors?: string[]
}

export interface CreateMetadataOptionRequest {
  category: string
  value: string
}

export interface UpdateMetadataOptionRequest {
  value?: string
  is_active?: boolean
}

export interface MetadataOptionResponse {
  success: boolean
  option?: MetadataOption & {
    category: string
    created_at: string
    updated_at: string
  }
  message: string
  errors?: string[]
}

// ============================================================================
// HEALTH CHECK TYPES
// ============================================================================

export interface HealthResponse {
  status: string
  version: string
}

// ============================================================================
// CONVERSATION TYPES
// ============================================================================

// Base types from Drizzle ORM (re-exported for convenience)
import type { Conversation as DrizzleConversation, Message as DrizzleMessage } from '@/lib/db'

// API-specific types that extend or transform Drizzle types
export interface ConversationWithMessages extends DrizzleConversation {
  messages?: DrizzleMessage[]
  messageCount?: number
}

// Re-export Drizzle types with their original names
export type Conversation = DrizzleConversation
export type Message = DrizzleMessage

export interface ConversationsResponse {
  conversations: ConversationWithMessages[]
}

export interface ConversationResponse {
  conversation: ConversationWithMessages
}

export interface CreateConversationRequest {
  title: string
}

export interface UpdateConversationRequest {
  conversationId: string
  title: string
}

export interface CreateMessageRequest {
  conversationId: string
  role: 'user' | 'assistant'
  content: string
  searchResults?: any[]
}

export interface MessageResponse {
  message: Message
}



