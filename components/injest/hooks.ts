"use client"

type MetaResponse = {
  file_type?: string
  processing_method?: string
  metadata?: {
    title?: string
    region?: string
    year?: string
    company_category?: string
  }
}

export function useInjestActions() {
  // In a real app, replace these with actual API calls or TanStack Query mutations.
  async function extractMetadata({ file }: { file: File }): Promise<MetaResponse> {
    // Simulate metadata extraction response
    await sleep(600)
    const name = file.name.toLowerCase()
    return {
      file_type: name.split(".").pop(),
      processing_method: ["pdf", "pptx"].some((e) => name.endsWith(e)) ? "image_based" : "text_based",
      metadata: {
        title: file.name.replace(/\.[^/.]+$/, "") || "Untitled Document",
        region: "Global",
        year: "2024",
        company_category: "Technology",
      },
    }
  }

  async function generateDescription({ file }: { file: File }): Promise<{ description: string }> {
    await sleep(800)
    return {
      description: `This document titled "${file.name}" contains research insights, methodology notes, and strategic findings across multiple regions.`,
    }
  }

  async function anonymizeContent(args: {
    content: string
    client_category: string
    jargons: Array<{ jargon: string; replacement: string }>
    document_description: string
  }): Promise<{ success: boolean; anonymized_content: string; errors?: string[] }> {
    await sleep(800)
    let text = args.content || args.document_description
    args.jargons.forEach((j) => {
      const re = new RegExp(j.jargon.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi")
      text = text.replace(re, j.replacement)
    })
    return { success: true, anonymized_content: text }
  }

  async function submitDocument(_: {
    file_name: string
    file_type: string
    file_size: number
    processing_method: string
    anonymized_title: string
    year_of_study: string
    study_region: string
    status: string
    client_categories: string[]
    study_types: string[]
    research_methodologies: string[]
    consumer_segments: string[]
    miscellaneous_tags: string[]
    anonymized_text: string
    document_description: string
    jargons: Array<{ jargon: string; replacement: string }>
  }): Promise<{ success: boolean; document_id?: string; errors?: string[] }> {
    await sleep(600)
    return { success: true, document_id: Math.random().toString(36).slice(2, 10) }
  }

  return { extractMetadata, generateDescription, anonymizeContent, submitDocument }
}

function sleep(ms: number) {
  return new Promise((res) => setTimeout(res, ms))
}
