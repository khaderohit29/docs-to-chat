"use client"

import type React from "react"
import { useState, useEffect } from "react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  MultiSelect,
  MultiSelectTrigger,
  MultiSelectValue,
  MultiSelectContent,
  MultiSelectItem,
} from "@/components/ui/multi-select"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import { Info } from "lucide-react"
import type { IngestForm } from "@/components/ingest/types"
import { EditMetadataDialog } from "@/components/ingest/edit-metadata-dialog"
import { API_CONFIG } from "@/lib/api-config"
import { authorizedFetch } from "@/lib/authorized-fetch"

interface MetadataOption {
  id: string
  value: string
}

interface MetadataOptions {
  client_category: MetadataOption[]
  consumer_segment: MetadataOption[]
  methodology: MetadataOption[]
  study_type: MetadataOption[]
  misc_tag: MetadataOption[]
}

export function StepMetadata({
  form,
  setForm,
  onBack,
  onNext,
  isGenerating = false,
}: {
  form: IngestForm
  setForm: React.Dispatch<React.SetStateAction<IngestForm>>
  onBack: () => void
  onNext: () => void | Promise<void>
  isGenerating?: boolean
}) {
  const [options, setOptions] = useState<MetadataOptions>({
    client_category: [],
    consumer_segment: [],
    methodology: [],
    study_type: [],
    misc_tag: [],
  })
  const [loadingOptions, setLoadingOptions] = useState(true)

  const fetchMetadataOptions = async () => {
    setLoadingOptions(true)
    try {
      const response = await authorizedFetch(`${API_CONFIG.baseUrl}/metadata-options`)
      const data = await response.json()
      if (data.success) {
        setOptions(data.options)
      }
    } catch (error) {
      console.error("Failed to fetch metadata options:", error)
    } finally {
      setLoadingOptions(false)
    }
  }

  useEffect(() => {
    fetchMetadataOptions()
  }, [])

  const clientCategoryOptions = options.client_category.map((opt) => ({
    label: opt.value,
    value: opt.value,
  }))

  const consumerSegmentOptions = options.consumer_segment.map((opt) => ({
    label: opt.value,
    value: opt.value,
  }))

  const methodologyOptions = options.methodology.map((opt) => ({
    label: opt.value,
    value: opt.value,
  }))

  const studyTypeOptions = options.study_type.map((opt) => ({
    label: opt.value,
    value: opt.value,
  }))

  const miscTagOptions = options.misc_tag.map((opt) => ({
    label: opt.value,
    value: opt.value,
  }))

  return (
    <Card className="w-full">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <CardTitle className="text-xl font-semibold">Step 2: Enter Metadata</CardTitle>
        <EditMetadataDialog onOptionsUpdated={fetchMetadataOptions} />
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="grid gap-2 md:col-span-2">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              placeholder="Enter document title"
              value={form.anonymized_title || ""}
              onChange={(e) => setForm((f) => ({ ...f, anonymized_title: e.target.value }))}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="year-of-study">Year of Study</Label>
            <Input
              id="year-of-study"
              type="number"
              inputMode="numeric"
              placeholder="e.g., 2024"
              value={form.year_of_study || ""}
              onChange={(e) => setForm((f) => ({ ...f, year_of_study: e.target.value }))}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="region">Study Region</Label>
            <Input
              id="region"
              placeholder="e.g., Thailand, Southeast Asia, Global"
              value={form.study_region || ""}
              onChange={(e) => setForm((f) => ({ ...f, study_region: e.target.value }))}
            />
          </div>

          <div className="grid gap-2">
            <div className="flex items-center gap-2">
              <Label htmlFor="company-name">Company Name</Label>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex items-center justify-center rounded-full focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                    aria-label="Company name information"
                  >
                    <Info className="h-4 w-4 text-muted-foreground" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  <p className="max-w-xs">
                    The company name will be replaced with the selected company category during document anonymization.
                  </p>
                </TooltipContent>
              </Tooltip>
            </div>
            <Input
              id="company-name"
              placeholder="Enter company name"
              value={form.company_name || ""}
              onChange={(e) => setForm((f) => ({ ...f, company_name: e.target.value }))}
            />
          </div>

          <div className="grid gap-2">
            <Label>Client Categories</Label>
            <MultiSelect
              values={form.client_categories}
              onValuesChange={(values) => setForm((f) => ({ ...f, client_categories: values }))}
            >
              <MultiSelectTrigger className="w-full">
                <MultiSelectValue placeholder="Select client categories" />
              </MultiSelectTrigger>
              <MultiSelectContent>
                {clientCategoryOptions.map((option) => (
                  <MultiSelectItem key={option.value} value={option.value}>
                    {option.label}
                  </MultiSelectItem>
                ))}
              </MultiSelectContent>
            </MultiSelect>
          </div>

          <div className="grid gap-2">
            <Label>Study Types</Label>
            <MultiSelect
              values={form.study_types}
              onValuesChange={(values) => setForm((f) => ({ ...f, study_types: values }))}
            >
              <MultiSelectTrigger className="w-full">
                <MultiSelectValue placeholder="Select study types" />
              </MultiSelectTrigger>
              <MultiSelectContent>
                {studyTypeOptions.map((option) => (
                  <MultiSelectItem key={option.value} value={option.value}>
                    {option.label}
                  </MultiSelectItem>
                ))}
              </MultiSelectContent>
            </MultiSelect>
          </div>

          <div className="grid gap-2">
            <Label>Research Methodologies</Label>
            <MultiSelect
              values={form.research_methodologies}
              onValuesChange={(values) => setForm((f) => ({ ...f, research_methodologies: values }))}
            >
              <MultiSelectTrigger className="w-full">
                <MultiSelectValue placeholder="Select methodologies" />
              </MultiSelectTrigger>
              <MultiSelectContent>
                {methodologyOptions.map((option) => (
                  <MultiSelectItem key={option.value} value={option.value}>
                    {option.label}
                  </MultiSelectItem>
                ))}
              </MultiSelectContent>
            </MultiSelect>
          </div>

          <div className="grid gap-2">
            <Label>Consumer Segments</Label>
            <MultiSelect
              values={form.consumer_segments}
              onValuesChange={(values) => setForm((f) => ({ ...f, consumer_segments: values }))}
            >
              <MultiSelectTrigger className="w-full">
                <MultiSelectValue placeholder="Select segments" />
              </MultiSelectTrigger>
              <MultiSelectContent>
                {consumerSegmentOptions.map((option) => (
                  <MultiSelectItem key={option.value} value={option.value}>
                    {option.label}
                  </MultiSelectItem>
                ))}
              </MultiSelectContent>
            </MultiSelect>
          </div>

          <div className="grid gap-2">
            <Label>Miscellaneous Tags</Label>
            <MultiSelect
              values={form.miscellaneous_tags}
              onValuesChange={(values) => setForm((f) => ({ ...f, miscellaneous_tags: values }))}
            >
              <MultiSelectTrigger className="w-full">
                <MultiSelectValue placeholder="Select tags" />
              </MultiSelectTrigger>
              <MultiSelectContent>
                {miscTagOptions.map((option) => (
                  <MultiSelectItem key={option.value} value={option.value}>
                    {option.label}
                  </MultiSelectItem>
                ))}
              </MultiSelectContent>
            </MultiSelect>
          </div>
        </div>

        <div className="mt-8 flex gap-3">
          <Button variant="outline" onClick={onBack} className="flex-1 bg-transparent" disabled={isGenerating}>
            Back
          </Button>
          <Button onClick={onNext} className="flex-1" disabled={isGenerating}>
            {isGenerating ? (
              <>
                <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-background border-t-transparent" />
                Generating Description...
              </>
            ) : (
              "Next"
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
