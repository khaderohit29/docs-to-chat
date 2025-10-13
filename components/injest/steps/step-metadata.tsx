"use client"

import type React from "react"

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
import type { InjestForm } from "@/components/injest/types"

const clientCategoryOptions = [
  { label: "FMCG", value: "FMCG" },
  { label: "Automotive", value: "Automotive" },
  { label: "Hospitality", value: "Hospitality" },
  { label: "NGO", value: "NGO" },
  { label: "Technology", value: "Technology" },
  { label: "Finance", value: "Finance" },
  { label: "Healthcare", value: "Healthcare" },
  { label: "Retail", value: "Retail" },
  { label: "Energy", value: "Energy" },
  { label: "Telecom", value: "Telecom" },
]

const consumerSegmentOptions = [
  { label: "Senior", value: "Senior" },
  { label: "Gen Z", value: "Gen Z" },
  { label: "HB (high-builder)", value: "HB (high-builder)" },
]

const methodologyOptions = [
  { label: "Semiotic Analysis", value: "semiotic analysis" },
  { label: "IDIs", value: "IDIs" },
  { label: "Quantitative Survey", value: "quantitative survey" },
]

const studyTypeOptions = [
  { label: "Innovation Study", value: "Innovation study" },
  { label: "Consumer Research Study", value: "Consumer research study" },
  { label: "Strategic Report", value: "Strategic report" },
]

const miscTagOptions = [
  { label: "Award-winning", value: "award-winning" },
  { label: "Exploratory Study", value: "exploratory study" },
  { label: "New Methodology", value: "new methodology" },
]

export function StepMetadata({
  form,
  setForm,
  onBack,
  onNext,
  isGenerating = false,
}: {
  form: InjestForm
  setForm: React.Dispatch<React.SetStateAction<InjestForm>>
  onBack: () => void
  onNext: () => void | Promise<void>
  isGenerating?: boolean
}) {
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl font-semibold">Step 2: Enter Metadata</CardTitle>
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

          <div className="grid gap-2 md:col-span-2">
            <Label className="text-sm font-medium">Detected Client Categories</Label>
            {form.client_categories.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                {form.client_categories.map((c) => (
                  <span key={c} className="inline-flex items-center rounded-full bg-secondary px-2 py-0.5 text-xs">
                    {c}
                  </span>
                ))}
              </div>
            ) : (
              <span className="text-sm text-muted-foreground">No categories detected</span>
            )}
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
