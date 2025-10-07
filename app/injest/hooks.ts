"use client"

// Import using require fallback to tolerate missing types in some envs
import { useMutation, UseMutationResult } from '@tanstack/react-query'

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000"

type ExtractMetadataResponse = {
  metadata?: {
    title?: string
    region?: string
    year?: string
    company_name?: string
    company_category?: string
  }
  file_type?: string
  processing_method?: string
  use_gemini?: boolean
}

type GenerateDescriptionPayload = {
  file: File
  useGemini?: boolean
}

export function useGenerateDescription() {
  return useMutation<{ description: string; success: boolean; warnings?: string[]; file_type?: string; processing_method?: string; use_gemini?: boolean }, Error, GenerateDescriptionPayload>({
    mutationFn: async ({ file, useGemini }: GenerateDescriptionPayload) => {
      const formData = new FormData()
      formData.append("file", file)
      if (useGemini !== undefined) {
        formData.append("use_gemini", String(useGemini))
      }
      const res = await fetch(`${API_BASE}/generate-description`, { method: 'POST', body: formData })
      if (!res.ok) throw new Error(await res.text())
      return res.json()
    },
  })
}

type AnonymizePayload = { content: string; client_category: string; jargons: Array<{ jargon: string; replacement: string }>; document_description?: string }

export function useAnonymize(): UseMutationResult<{ anonymized_content: string; success: boolean; errors: string[] }, Error, AnonymizePayload> {
  return useMutation<{ anonymized_content: string; success: boolean; errors: string[] }, Error, AnonymizePayload>({
    mutationFn: async (payload: AnonymizePayload) => {
      const res = await fetch(`${API_BASE}/anonymize`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      if (!res.ok) throw new Error(await res.text())
      return res.json()
    },
  })
}

type ExtractMetadataPayload = {
  file: File
  useGemini?: boolean
}

export function useExtractMetadata(): UseMutationResult<ExtractMetadataResponse, Error, ExtractMetadataPayload> {
  return useMutation<ExtractMetadataResponse, Error, ExtractMetadataPayload>({
    mutationFn: async ({ file, useGemini }: ExtractMetadataPayload) => {
      const formData = new FormData()
      formData.append("file", file)
      if (useGemini !== undefined) {
        formData.append("use_gemini", String(useGemini))
      }
      const res = await fetch(`${API_BASE}/extract-metadata`, { method: 'POST', body: formData })
      if (!res.ok) throw new Error(await res.text())
      return res.json()
    },
  })
}


