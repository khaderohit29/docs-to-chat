"use client"

// Import using require fallback to tolerate missing types in some envs
import { useMutation, type UseMutationResult } from "@tanstack/react-query"
import { authorizedFetch } from "@/lib/authorized-fetch"

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000"

type ExtractMetadataResponse = {
  metadata?: {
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
  file_type?: string
  processing_method?: string
  use_gemini?: boolean
}

type GenerateDescriptionPayload = {
  file: File
}

export function useGenerateDescription() {
  return useMutation<
    {
      description: string
      success: boolean
      warnings?: string[]
      file_type?: string
      processing_method?: string
      use_gemini?: boolean
    },
    Error,
    GenerateDescriptionPayload
  >({
    mutationFn: async ({ file }: GenerateDescriptionPayload) => {
      const formData = new FormData()
      formData.append("file", file)
      const res = await authorizedFetch(`${API_BASE}/generate-description`, { method: "POST", body: formData })
      if (!res.ok) throw new Error(await res.text())
      return res.json()
    },
  })
}

type AnonymizePayload = {
  content: string
  client_category: string
  company_name?: string
  jargons: Array<{ jargon: string; replacement: string }>
  document_description?: string
}

export function useAnonymize(): UseMutationResult<
  { anonymized_content: string; success: boolean; errors: string[] },
  Error,
  AnonymizePayload
> {
  return useMutation<{ anonymized_content: string; success: boolean; errors: string[] }, Error, AnonymizePayload>({
    mutationFn: async (payload: AnonymizePayload) => {
      const res = await authorizedFetch(`${API_BASE}/anonymize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      if (!res.ok) throw new Error(await res.text())
      return res.json()
    },
  })
}

type ExtractMetadataPayload = {
  file: File
}

export function useExtractMetadata(): UseMutationResult<ExtractMetadataResponse, Error, ExtractMetadataPayload> {
  return useMutation<ExtractMetadataResponse, Error, ExtractMetadataPayload>({
    mutationFn: async ({ file }: ExtractMetadataPayload) => {
      const formData = new FormData()
      formData.append("file", file)
      const res = await authorizedFetch(`${API_BASE}/extract-metadata`, { method: "POST", body: formData })
      if (!res.ok) throw new Error(await res.text())
      return res.json()
    },
  })
}

type SubmitDocumentPayload = {
  file_name: string
  file_type?: string
  file_size?: number
  processing_method?: string
  anonymized_title?: string
  year_of_study?: string
  study_region?: string
  company_name?: string
  status?: string
  client_categories?: string[]
  study_types?: string[]
  research_methodologies?: string[]
  consumer_segments?: string[]
  miscellaneous_tags?: string[]
  anonymized_text: string
  document_description?: string
  jargons?: Array<{ jargon: string; replacement: string }>
}

type SubmitDocumentResponse = {
  success: boolean
  document_id?: string
  message: string
  errors?: string[]
}

export function useSubmitDocument(): UseMutationResult<SubmitDocumentResponse, Error, SubmitDocumentPayload> {
  return useMutation<SubmitDocumentResponse, Error, SubmitDocumentPayload>({
    mutationFn: async (payload: SubmitDocumentPayload) => {
      const res = await authorizedFetch(`${API_BASE}/submit-document`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const errorText = await res.text()
        throw new Error(errorText || "Failed to submit document")
      }
      return res.json()
    },
  })
}
