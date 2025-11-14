"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  MultiSelect,
  MultiSelectTrigger,
  MultiSelectValue,
  MultiSelectContent,
  MultiSelectItem,
} from "@/components/ui/multi-select"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import { Loader2, Info, FileText, ChevronDown, ChevronUp } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import type { Document, UpdateDocumentRequest } from "@/lib/hooks/api"
import { useMetadataOptions } from "@/lib/hooks/api"
import { formatDate } from "@/lib/utils"
import { StudyRegionSelect } from "@/components/ingest/study-region-select"

interface EditDocumentDialogProps {
  document: Document | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdate: (request: UpdateDocumentRequest) => Promise<void>
  isLoading: boolean
}

export function EditDocumentDialog({
  document,
  open,
  onOpenChange,
  onUpdate,
  isLoading,
}: EditDocumentDialogProps) {
  const { data: metadataData, isLoading: loadingOptions } = useMetadataOptions()

  const options = metadataData?.success ? metadataData.options : {
    client_category: [],
    consumer_segment: [],
    methodology: [],
    study_type: [],
    misc_tag: [],
  }

  const clientCategoryOptions = (options.client_category || []).map((opt) => ({
    label: opt.value,
    value: opt.value,
  }))

  const consumerSegmentOptions = (options.consumer_segment || []).map((opt) => ({
    label: opt.value,
    value: opt.value,
  }))

  const methodologyOptions = (options.methodology || []).map((opt) => ({
    label: opt.value,
    value: opt.value,
  }))

  const studyTypeOptions = (options.study_type || []).map((opt) => ({
    label: opt.value,
    value: opt.value,
  }))

  const miscTagOptions = (options.misc_tag || []).map((opt) => ({
    label: opt.value,
    value: opt.value,
  }))

  const [formData, setFormData] = useState({
    anonymized_title: "",
    year_of_study: "",
    study_region: "",
    company_name: "",
    document_description: "",
    client_categories: [] as string[],
    study_types: [] as string[],
    research_methodologies: [] as string[],
    consumer_segments: [] as string[],
    miscellaneous_tags: [] as string[],
  })
  const [isDescriptionOpen, setIsDescriptionOpen] = useState(false)

  useEffect(() => {
    if (document) {
      setFormData({
        anonymized_title: document.anonymized_title || "",
        year_of_study: document.year_of_study || "",
        study_region: document.study_region || "",
        company_name: document.company_name || "",
        document_description: document.document_description || "",
        client_categories: document.client_categories || [],
        study_types: document.study_types || [],
        research_methodologies: document.research_methodologies || [],
        consumer_segments: document.consumer_segments || [],
        miscellaneous_tags: document.miscellaneous_tags || [],
      })
    }
  }, [document])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!document) return

    await onUpdate({
      documentId: document.id,
      anonymized_title: formData.anonymized_title || null,
      year_of_study: formData.year_of_study || null,
      study_region: formData.study_region || null,
      company_name: formData.company_name || null,
      document_description: formData.document_description || null,
      client_categories: formData.client_categories,
      study_types: formData.study_types,
      research_methodologies: formData.research_methodologies,
      consumer_segments: formData.consumer_segments,
      miscellaneous_tags: formData.miscellaneous_tags,
    })
  }

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return "N/A"
    const kb = bytes / 1024
    if (kb < 1024) return `${kb.toFixed(1)} KB`
    const mb = kb / 1024
    return `${mb.toFixed(1)} MB`
  }

  const getStatusBadgeVariant = (status: string) => {
    switch (status?.toLowerCase()) {
      case "processed":
        return "default" as const
      case "processing":
        return "secondary" as const
      case "failed":
        return "destructive" as const
      case "uploaded":
      default:
        return "outline" as const
    }
  }

  if (!document) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[800px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Document Metadata</DialogTitle>
          <DialogDescription>
            Update the metadata for this document
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* View-only Document Information */}
          <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
            <div className="flex items-center gap-2 mb-3">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-sm font-semibold">Document Information</h3>
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <Label className="text-xs text-muted-foreground">File Name</Label>
                <p className="font-medium mt-1">{document.file_name}</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">File Type</Label>
                <div className="mt-1">
                  {document.file_type ? (
                    <Badge variant="outline" className="text-xs">
                      {document.file_type.toUpperCase()}
                    </Badge>
                  ) : (
                    <p className="text-muted-foreground">N/A</p>
                  )}
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">File Size</Label>
                <p className="font-medium mt-1">{formatFileSize(document.file_size)}</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Status</Label>
                <div className="mt-1">
                  <Badge variant={getStatusBadgeVariant(document.status)}>
                    {document.status}
                  </Badge>
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Total Chunks</Label>
                <p className="font-medium mt-1">{document.total_chunks}</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Created</Label>
                <p className="font-medium mt-1">{formatDate(document.created_at)}</p>
              </div>
              {document.creator_name && (
                <div className="col-span-2">
                  <Label className="text-xs text-muted-foreground">Created By</Label>
                  <p className="font-medium mt-1">
                    {document.creator_name}
                    {document.creator_email && (
                      <span className="text-muted-foreground ml-2">
                        ({document.creator_email})
                      </span>
                    )}
                  </p>
                </div>
              )}
            </div>
          </div>

          <Separator />

          {/* Editable Metadata Section */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold">Metadata</h3>
            
            <div className="grid gap-4 md:grid-cols-2">
              <div className="grid gap-2 md:col-span-2">
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  placeholder="Enter document title"
                  value={formData.anonymized_title}
                  onChange={(e) =>
                    setFormData({ ...formData, anonymized_title: e.target.value })
                  }
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="year-of-study">Year of Study</Label>
                <Input
                  id="year-of-study"
                  type="number"
                  inputMode="numeric"
                  placeholder="e.g., 2024"
                  value={formData.year_of_study}
                  onChange={(e) =>
                    setFormData({ ...formData, year_of_study: e.target.value })
                  }
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="region">Study Region</Label>
                <StudyRegionSelect
                  value={formData.study_region || ""}
                  onChange={(value) =>
                    setFormData({ ...formData, study_region: value })
                  }
                  placeholder="e.g., Thailand, Southeast Asia, Global"
                  disabled={isLoading}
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
                  value={formData.company_name}
                  onChange={(e) =>
                    setFormData({ ...formData, company_name: e.target.value })
                  }
                />
              </div>

              <div className="grid gap-2">
                <Label>Client Categories</Label>
                <MultiSelect
                  values={formData.client_categories}
                  onValuesChange={(values) =>
                    setFormData({ ...formData, client_categories: values })
                  }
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
                  values={formData.study_types}
                  onValuesChange={(values) =>
                    setFormData({ ...formData, study_types: values })
                  }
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
                  values={formData.research_methodologies}
                  onValuesChange={(values) =>
                    setFormData({ ...formData, research_methodologies: values })
                  }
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
                  values={formData.consumer_segments}
                  onValuesChange={(values) =>
                    setFormData({ ...formData, consumer_segments: values })
                  }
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
                  values={formData.miscellaneous_tags}
                  onValuesChange={(values) =>
                    setFormData({ ...formData, miscellaneous_tags: values })
                  }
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

            {/* Collapsible Description Section */}
            <div className="border rounded-lg">
              <button
                type="button"
                onClick={() => setIsDescriptionOpen(!isDescriptionOpen)}
                className="w-full flex items-center justify-between p-3 hover:bg-muted/50 transition-colors"
              >
                <Label htmlFor="description" className="text-sm font-medium cursor-pointer">
                  Description
                </Label>
                {isDescriptionOpen ? (
                  <ChevronUp className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                )}
              </button>
              {isDescriptionOpen && (
                <div className="p-3 pt-0">
                  <Textarea
                    id="description"
                    placeholder="Document description or summary"
                    value={formData.document_description}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        document_description: e.target.value,
                      })
                    }
                    rows={4}
                  />
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isLoading || loadingOptions}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isLoading || loadingOptions} className="flex-1">
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Updating...
                  </>
                ) : (
                  "Update Document"
                )}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

