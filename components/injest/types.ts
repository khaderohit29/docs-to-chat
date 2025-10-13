export type InjestForm = {
    anonymized_title: string
    year_of_study: string
    study_region: string
    status: "uploaded" | "completed"
    client_categories: string[]
    study_types: string[]
    research_methodologies: string[]
    consumer_segments: string[]
    miscellaneous_tags: string[]
  }
  
  export type Jargon = { id: string; jargon: string; replacement: string }
  