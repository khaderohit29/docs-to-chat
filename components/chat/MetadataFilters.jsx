"use client"

import React, { useState } from "react"
import { Filter, X, ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useFilterOptions } from "@/lib/hooks/api"

export default function MetadataFilters({ filters, onFiltersChange }) {
  const [open, setOpen] = useState(false)
  const { options: metadataOptions, isLoading, error } = useFilterOptions()

  const handleFilterChange = (field, value) => {
    onFiltersChange({ ...filters, [field]: value })
  }

  const handleArrayFilterToggle = (field, value) => {
    const current = filters[field] || []
    const updated = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value]
    onFiltersChange({ ...filters, [field]: updated })
  }

  const clearFilters = () => {
    onFiltersChange({})
  }

  const activeFilterCount = Object.keys(filters).reduce((count, key) => {
    const value = filters[key]
    if (Array.isArray(value)) {
      return count + value.length
    }
    if (value && value !== "") {
      return count + 1
    }
    return count
  }, 0)

  const renderOptions = (options, field) => {
    if (isLoading) {
      return <div className="text-xs text-zinc-500 p-2">Loading options...</div>
    }
    if (error) {
      return <div className="text-xs text-red-500 p-2">Failed to load options</div>
    }
    if (options && options.length > 0) {
      return options.map((option) => (
        <label
          key={option}
          className="flex items-center gap-2 cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-800 p-1.5 rounded"
        >
          <input
            type="checkbox"
            checked={(filters[field] || []).includes(option)}
            onChange={() => handleArrayFilterToggle(field, option)}
            className="rounded"
          />
          <span className="text-xs">{option}</span>
        </label>
      ))
    }
    return <div className="text-xs text-zinc-500 p-2">No options available</div>
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="gap-2 text-xs h-8 border-zinc-300 dark:border-zinc-700"
        >
          <Filter className="h-3.5 w-3.5" />
          Filters
          {activeFilterCount > 0 && (
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-xs">
              {activeFilterCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96 p-0" align="start">
        <div className="flex items-center justify-between border-b p-3">
          <div className="font-semibold text-sm">Filter by Metadata</div>
          {activeFilterCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              className="h-6 px-2 text-xs"
            >
              Clear all
            </Button>
          )}
        </div>

        <ScrollArea className="h-[500px]">
          <div className="p-3 space-y-4">
            {/* Year Range */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Year of Study</Label>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Input
                    type="number"
                    placeholder="From"
                    value={filters.year_from || ""}
                    onChange={(e) => handleFilterChange("year_from", e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
                <div>
                  <Input
                    type="number"
                    placeholder="To"
                    value={filters.year_to || ""}
                    onChange={(e) => handleFilterChange("year_to", e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
              </div>
            </div>

            <Separator />

            {/* Study Region */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Study Region</Label>
              <Input
                type="text"
                placeholder="e.g., India, USA, Europe"
                value={filters.study_region || ""}
                onChange={(e) => handleFilterChange("study_region", e.target.value)}
                className="h-8 text-xs"
              />
            </div>

            <Separator />

            {/* Client Categories */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Client Categories</Label>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {renderOptions(metadataOptions.client_categories, "client_categories")}
              </div>
            </div>

            <Separator />

            {/* Study Types */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Study Types</Label>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {renderOptions(metadataOptions.study_types, "study_types")}
              </div>
            </div>

            <Separator />

            {/* Research Methodologies */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Research Methodologies</Label>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {renderOptions(metadataOptions.research_methodologies, "research_methodologies")}
              </div>
            </div>

            <Separator />

            {/* Consumer Segments */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Consumer Segments</Label>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {renderOptions(metadataOptions.consumer_segments, "consumer_segments")}
              </div>
            </div>

            <Separator />

            {/* Miscellaneous Tags */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Miscellaneous Tags</Label>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {renderOptions(metadataOptions.miscellaneous_tags, "miscellaneous_tags")}
              </div>
            </div>
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  )
}

// Active filters display component
export function ActiveFilters({ filters, onRemove }) {
  const filterLabels = {
    year_from: "Year from",
    year_to: "Year to",
    study_region: "Region",
    client_categories: "Client",
    study_types: "Study Type",
    research_methodologies: "Methodology",
    consumer_segments: "Segment",
    miscellaneous_tags: "Tag",
  }

  const activeFilters = []

  Object.keys(filters).forEach((key) => {
    const value = filters[key]
    if (Array.isArray(value) && value.length > 0) {
      value.forEach((v) => {
        activeFilters.push({ key, value: v, label: filterLabels[key] })
      })
    } else if (value && value !== "") {
      activeFilters.push({ key, value, label: filterLabels[key] })
    }
  })

  if (activeFilters.length === 0) return null

  return (
    <div className="flex flex-wrap gap-1.5 mb-2">
      {activeFilters.map((filter, idx) => (
        <Badge
          key={idx}
          variant="secondary"
          className="gap-1 px-2 py-0.5 text-xs"
        >
          <span className="text-zinc-500 dark:text-zinc-400">{filter.label}:</span>
          <span>{filter.value}</span>
          <button
            onClick={() => {
              if (Array.isArray(filters[filter.key])) {
                const updated = filters[filter.key].filter((v) => v !== filter.value)
                onRemove(filter.key, updated.length > 0 ? updated : undefined)
              } else {
                onRemove(filter.key, undefined)
              }
            }}
            className="ml-0.5 hover:text-red-600"
          >
            <X className="h-2.5 w-2.5" />
          </button>
        </Badge>
      ))}
    </div>
  )
}

