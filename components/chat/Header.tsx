"use client"
import { Asterisk, MoreHorizontal, Menu, ChevronDown, FilterIcon, Filter, FileText, X } from "lucide-react"
import { useState } from "react"
import { ThemeToggle } from "@/components/theme/theme-toggle"
import { Button } from "../ui/button"
import FilterDialog from "./FilterDialog"
import { useGetAllDocuments } from "@/lib/hooks/api"
import { Badge } from "@/components/ui/badge"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"

interface DocumentDetails {
  id: string;
  fileName: string;
  title: string | null;
  year: string | null;
  region: string | null;
  clientCategories: string[];
  studyTypes: string[];
  researchMethodologies: string[];
  consumerSegments: string[];
  miscTags: string[];
}

interface HeaderProps {
  createNewChat: () => void;
  sidebarCollapsed: boolean;
  setSidebarOpen: (open: boolean) => void;
  onFilterChange: (filters: string[]) => void;
  currentFilters?: string[];
  onClearFilters?: () => void;
}

export default function Header({ 
  createNewChat, 
  sidebarCollapsed, 
  setSidebarOpen, 
  onFilterChange, 
  currentFilters = [], 
  onClearFilters 
}: HeaderProps) {

  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [isFilterDialogOpen, setIsFilterDialogOpen] = useState(false)
  const [isFilterPopoverOpen, setIsFilterPopoverOpen] = useState(false)
  
  const { data: documentsData } = useGetAllDocuments()
  
  // Get document details for display
  const getDocumentDetails = (docId: string): DocumentDetails | null => {
    const doc = documentsData?.documents?.find((d: { id: string }) => d.id === docId)
    if (!doc) return null
    return {
      id: doc.id,
      fileName: doc.file_name,
      title: doc.anonymized_title,
      year: doc.year_of_study,
      region: doc.study_region,
      clientCategories: doc.client_categories || [],
      studyTypes: doc.study_types || [],
      researchMethodologies: doc.research_methodologies || [],
      consumerSegments: doc.consumer_segments || [],
      miscTags: doc.miscellaneous_tags || []
    }
  }


  return (
    <div className="sticky top-0 z-30 flex items-center gap-2 px-4 py-3 ">
      {sidebarCollapsed && (
        <button
          onClick={() => setSidebarOpen(true)}
          className="md:hidden inline-flex items-center justify-center rounded-lg p-2 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:hover:bg-zinc-800"
          aria-label="Open sidebar"
        >
          <Menu className="h-5 w-5" />
        </button>
      )}

  
      <div className="ml-auto flex items-center gap-2">
        <ThemeToggle />
        {currentFilters && currentFilters.length > 0 ? (
          <div className="flex items-center gap-2">
            <Popover open={isFilterPopoverOpen} onOpenChange={setIsFilterPopoverOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2"
                >
                  <Filter className="h-4 w-4" />
                  <span className="text-sm">
                    Filtering by {currentFilters.length} document{currentFilters.length !== 1 ? 's' : ''}
                  </span>
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[420px] max-w-[calc(100vw-32px)] p-0" align="end">
                <div className="flex items-center justify-between border-b p-3">
                  <div className="font-semibold text-sm">Active Document Filters</div>
                  {onClearFilters && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        onClearFilters()
                        setIsFilterPopoverOpen(false)
                      }}
                      className="h-6 px-2 text-xs"
                    >
                      Clear all
                    </Button>
                  )}
                </div>
                <ScrollArea className="h-[400px]">
                  <div className="p-3 space-y-2">
                    {currentFilters.map((docId) => {
                      const doc = getDocumentDetails(docId)
                      if (!doc) return null
                      
                      return (
                        <div
                          key={docId}
                          className="p-3 rounded-md border border-border bg-card hover:border-ring transition-colors w-full"
                        >
                          <div className="flex items-start gap-3">
                            <FileText className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                            <div className="flex-1 min-w-0 space-y-2 break-words">
                              <div>
                                <h4 className="font-medium text-sm text-foreground break-words line-clamp-2">
                                  {doc.title || doc.fileName}
                                </h4>
                                {doc.title && doc.fileName !== doc.title && (
                                  <p className="text-xs text-muted-foreground break-all mt-0.5 line-clamp-1">
                                    {doc.fileName}
                                  </p>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                {doc.year && (
                                  <span className="flex items-center gap-1">
                                    <span className="font-medium">Year:</span>
                                    <span>{doc.year}</span>
                                  </span>
                                )}
                                {doc.region && (
                                  <span className="flex items-center gap-1">
                                    <span className="font-medium">Region:</span>
                                    <span>{doc.region}</span>
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {doc.clientCategories.length > 0 &&
                                  doc.clientCategories.map((cat, idx) => (
                                    <Badge key={idx} variant="secondary" className="text-[10px] px-1.5 py-0 whitespace-normal break-words">
                                      {cat}
                                    </Badge>
                                  ))}
                                {doc.studyTypes.length > 0 &&
                                  doc.studyTypes.map((type, idx) => (
                                    <Badge key={idx} variant="outline" className="text-[10px] px-1.5 py-0 whitespace-normal break-words">
                                      {type}
                                    </Badge>
                                  ))}
                                {doc.researchMethodologies.length > 0 &&
                                  doc.researchMethodologies.map((meth, idx) => (
                                    <Badge key={idx} variant="outline" className="text-[10px] px-1.5 py-0 whitespace-normal break-words">
                                      {meth}
                                    </Badge>
                                  ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </ScrollArea>
              </PopoverContent>
            </Popover>
            {onClearFilters && (
              <Button
                onClick={onClearFilters}
                variant="destructive"
                size="sm"
                aria-label="Clear filters"
              >
                <X className="h-4 w-4" />
                Clear
              </Button>
            )}
            <Button onClick={() => setIsFilterDialogOpen(true)} variant="outline" size="sm">
              <FilterIcon className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <Button onClick={() => setIsFilterDialogOpen(true)} variant="outline">
            Filter <FilterIcon className="h-4 w-4 ml-1" />
          </Button>
        )}
      </div>
      
      <FilterDialog
        open={isFilterDialogOpen}
        onOpenChange={setIsFilterDialogOpen}
        onApplyFilters={onFilterChange}
        currentFilters={currentFilters}
      />
    </div>
  )
}

