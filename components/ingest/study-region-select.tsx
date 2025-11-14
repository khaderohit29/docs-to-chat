"use client"

import React, { useState, useMemo } from "react"
import { Check, ChevronsUpDown, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useMetadataOptions } from "@/lib/hooks"
import type { MetadataOption } from "@/lib/types/api"
import { cn } from "@/lib/utils"

interface StudyRegionSelectProps {
  value?: string
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
}

export function StudyRegionSelect({
  value,
  onChange,
  placeholder = "Select or enter region...",
  disabled = false,
}: StudyRegionSelectProps) {
  const [open, setOpen] = useState(false)
  const [searchValue, setSearchValue] = useState("")
  const { data: metadataData, isLoading } = useMetadataOptions()

  // Get existing regions from metadata options
  const existingRegions = useMemo(() => {
    if (!metadataData?.success) return []
    const regions = metadataData.options.study_regions || []
    // Handle both string[] and MetadataOption[] formats
    return regions.map((region: string | MetadataOption) => 
      typeof region === 'string' ? region : region.value
    ).filter(Boolean) as string[]
  }, [metadataData])

  // Filter regions based on search
  const filteredRegions = useMemo(() => {
    if (!searchValue.trim()) return existingRegions
    const searchLower = searchValue.toLowerCase()
    return existingRegions.filter((region) =>
      region.toLowerCase().includes(searchLower)
    )
  }, [existingRegions, searchValue])

  // Check if the current value is a new region (not in existing regions)
  const isNewRegion = value && !existingRegions.includes(value)

  // Handle selection
  const handleSelect = (region: string) => {
    onChange(region)
    setOpen(false)
    setSearchValue("")
  }

  // Handle adding new region
  const handleAddNew = () => {
    const newRegion = searchValue.trim()
    if (newRegion && !existingRegions.includes(newRegion)) {
      onChange(newRegion)
      setOpen(false)
      setSearchValue("")
    }
  }

  // Check if we should show "Add new" option
  const showAddNew = searchValue.trim() && 
    !existingRegions.some(r => r.toLowerCase() === searchValue.trim().toLowerCase())

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between"
          disabled={disabled}
        >
          <span className={cn("truncate", !value && "text-muted-foreground")}>
            {value || placeholder}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
        <div className="flex flex-col">
          <div className="border-b p-2">
            <Input
              placeholder="Search or type new region..."
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              className="h-9"
              onKeyDown={(e) => {
                if (e.key === "Enter" && showAddNew) {
                  e.preventDefault()
                  handleAddNew()
                }
              }}
            />
          </div>
          <ScrollArea className="max-h-[300px]">
            <div className="p-1">
              {isLoading ? (
                <div className="p-2 text-sm text-muted-foreground text-center">
                  Loading regions...
                </div>
              ) : filteredRegions.length === 0 && !showAddNew ? (
                <div className="p-2 text-sm text-muted-foreground text-center">
                  {searchValue ? "No regions found" : "No regions available"}
                </div>
              ) : (
                <>
                  {filteredRegions.map((region) => (
                    <button
                      key={region}
                      type="button"
                      onClick={() => handleSelect(region)}
                      className={cn(
                        "relative flex w-full cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground",
                        value === region && "bg-accent text-accent-foreground"
                      )}
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4",
                          value === region ? "opacity-100" : "opacity-0"
                        )}
                      />
                      {region}
                    </button>
                  ))}
                  {showAddNew && (
                    <button
                      type="button"
                      onClick={handleAddNew}
                      className="relative flex w-full cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground border-t mt-1 pt-2"
                    >
                      <Plus className="mr-2 h-4 w-4" />
                      Add &quot;{searchValue.trim()}&quot;
                    </button>
                  )}
                  {isNewRegion && value && (
                    <div className="border-t mt-1 pt-1">
                      <button
                        type="button"
                        onClick={() => handleSelect(value)}
                        className={cn(
                          "relative flex w-full cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground",
                          "bg-accent text-accent-foreground"
                        )}
                      >
                        <Check className="mr-2 h-4 w-4 opacity-100" />
                        {value}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </ScrollArea>
        </div>
      </PopoverContent>
    </Popover>
  )
}

