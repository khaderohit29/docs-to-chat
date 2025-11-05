"use client"

import React, { useState, useMemo, useEffect } from "react"
import { Search, X, ChevronDown, Filter } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { useGetAllDocuments, useFilterOptions } from "@/lib/hooks/api"

interface Document {
  id: string;
  file_name?: string;
  anonymized_title?: string;
  year_of_study?: string;
  study_region?: string;
  client_categories?: string[];
  study_types?: string[];
  research_methodologies?: string[];
  consumer_segments?: string[];
  miscellaneous_tags?: string[];
  status?: string;
}

interface FilterDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApplyFilters: (filters: string[]) => void;
  currentFilters?: string[];
}

export default function FilterDialog({ open, onOpenChange, onApplyFilters, currentFilters = [] }: FilterDialogProps) {
  const [selectedDocuments, setSelectedDocuments] = useState<Set<string>>(new Set(currentFilters))
  const [searchTerm, setSearchTerm] = useState("")
  const [clientCategoriesFilter, setClientCategoriesFilter] = useState<string[]>([])
  const [studyTypesFilter, setStudyTypesFilter] = useState<string[]>([])
  const [researchMethodologiesFilter, setResearchMethodologiesFilter] = useState<string[]>([])
  const [consumerSegmentsFilter, setConsumerSegmentsFilter] = useState<string[]>([])
  const [miscTagsFilter, setMiscTagsFilter] = useState<string[]>([])
  const [regionsFilter, setRegionsFilter] = useState<string[]>([])
  const [yearFrom, setYearFrom] = useState("")
  const [yearTo, setYearTo] = useState("")
  const [filterDropdownOpen, setFilterDropdownOpen] = useState(false)
  
  const { data: documentsData, isLoading, error } = useGetAllDocuments()
  const { options: metadataOptions, isLoading: metadataLoading } = useFilterOptions()
  
  // Update selected documents when currentFilters change
  useEffect(() => {
    setSelectedDocuments(new Set(currentFilters))
  }, [currentFilters])
  
  const documents: Document[] = documentsData?.documents || []
  
  // Filter documents based on search and filters
  const filteredDocuments = useMemo(() => {
    return documents.filter(doc => {
      // Search filter
      const matchesSearch = !searchTerm || 
        doc.file_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        doc.anonymized_title?.toLowerCase().includes(searchTerm.toLowerCase())
      
      // Client categories filter
      const matchesCategories = clientCategoriesFilter.length === 0 || 
        (doc.client_categories && 
         clientCategoriesFilter.some(cat => doc.client_categories?.includes(cat)))
      
      // Study types filter
      const matchesStudyTypes = studyTypesFilter.length === 0 ||
        (doc.study_types &&
         studyTypesFilter.some(type => doc.study_types?.includes(type)))
      
      // Research methodologies filter
      const matchesMethodologies = researchMethodologiesFilter.length === 0 ||
        (doc.research_methodologies &&
         researchMethodologiesFilter.some(meth => doc.research_methodologies?.includes(meth)))
      
      // Consumer segments filter
      const matchesSegments = consumerSegmentsFilter.length === 0 ||
        (doc.consumer_segments &&
         consumerSegmentsFilter.some(seg => doc.consumer_segments?.includes(seg)))
      
      // Miscellaneous tags filter
      const matchesTags = miscTagsFilter.length === 0 ||
        (doc.miscellaneous_tags &&
         miscTagsFilter.some(tag => doc.miscellaneous_tags?.includes(tag)))
      
      // Region filter
      const matchesRegions = regionsFilter.length === 0 ||
        (doc.study_region && regionsFilter.includes(doc.study_region))
      
      // Year range filter
      let matchesYear = true
      if (yearFrom || yearTo) {
        const docYear = doc.year_of_study ? parseInt(doc.year_of_study) : null
        if (docYear !== null) {
          if (yearFrom && docYear < parseInt(yearFrom)) matchesYear = false
          if (yearTo && docYear > parseInt(yearTo)) matchesYear = false
        } else {
          matchesYear = false
        }
      }
      
      return matchesSearch && matchesCategories && matchesStudyTypes && 
             matchesMethodologies && matchesSegments && matchesTags && 
             matchesRegions && matchesYear
    })
  }, [
    documents, 
    searchTerm, 
    clientCategoriesFilter, 
    studyTypesFilter, 
    researchMethodologiesFilter,
    consumerSegmentsFilter,
    miscTagsFilter,
    regionsFilter,
    yearFrom,
    yearTo
  ])
  
  const handleSelectAll = () => {
    if (selectedDocuments.size === filteredDocuments.length) {
      setSelectedDocuments(new Set())
    } else {
      setSelectedDocuments(new Set(filteredDocuments.map(doc => doc.id)))
    }
  }
  
  const handleSelectDocument = (docId: string) => {
    const newSelected = new Set(selectedDocuments)
    if (newSelected.has(docId)) {
      newSelected.delete(docId)
    } else {
      newSelected.add(docId)
    }
    setSelectedDocuments(newSelected)
  }
  
  const handleApply = () => {
    onApplyFilters(Array.from(selectedDocuments))
    onOpenChange(false)
  }
  
  const handleClear = () => {
    setSearchTerm("")
    setClientCategoriesFilter([])
    setStudyTypesFilter([])
    setResearchMethodologiesFilter([])
    setConsumerSegmentsFilter([])
    setMiscTagsFilter([])
    setRegionsFilter([])
    setYearFrom("")
    setYearTo("")
  }
  
  const hasActiveFilters = searchTerm || 
    clientCategoriesFilter.length > 0 || 
    studyTypesFilter.length > 0 || 
    researchMethodologiesFilter.length > 0 || 
    consumerSegmentsFilter.length > 0 || 
    miscTagsFilter.length > 0 || 
    regionsFilter.length > 0 || 
    yearFrom || 
    yearTo
  
  const allSelected = filteredDocuments.length > 0 && selectedDocuments.size === filteredDocuments.length
  const someSelected = selectedDocuments.size > 0 && selectedDocuments.size < filteredDocuments.length
  
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="min-w-[95vw] w-full max-h-[90vh] flex flex-col p-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b flex-shrink-0">
          <DialogTitle className="text-xl font-semibold">Filter Documents <span className="text-sm ml-2 text-zinc-500 font-normal">(The selected documents will be used for chat.)</span></DialogTitle>
       
        </DialogHeader>
        
        <div className="flex-1 overflow-hidden flex flex-col">
          <div className="flex-1 overflow-y-auto overflow-x-auto px-6">
            <div className="space-y-4 py-4">
              {/* Search Bar */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-zinc-400" />
                <Input
                  placeholder="Search by file name or title..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
              
              {/* Filters, Clear Button, and Year Range - Three Columns */}
              <div className="grid grid-cols-3 gap-4">
              {/* Filters Dropdown Column */}
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Filters</Label>
                <Popover open={filterDropdownOpen} onOpenChange={setFilterDropdownOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full justify-between h-9"
                    >
                      <div className="flex items-center gap-2">
                        <Filter className="h-4 w-4" />
                        <span>
                          {clientCategoriesFilter.length + studyTypesFilter.length + researchMethodologiesFilter.length + consumerSegmentsFilter.length + miscTagsFilter.length + regionsFilter.length > 0
                            ? `${clientCategoriesFilter.length + studyTypesFilter.length + researchMethodologiesFilter.length + consumerSegmentsFilter.length + miscTagsFilter.length + regionsFilter.length} filter${(clientCategoriesFilter.length + studyTypesFilter.length + researchMethodologiesFilter.length + consumerSegmentsFilter.length + miscTagsFilter.length + regionsFilter.length) !== 1 ? 's' : ''} active`
                            : 'Select filters...'}
                        </span>
                      </div>
                      <ChevronDown className="h-4 w-4 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[900px] max-w-[95vw] p-4 max-h-[600px] min-h-[400px] overflow-y-auto" align="start">
                    <div className="space-y-4">
                      {/* Multi-Column Layout */}
                      <div className="grid grid-cols-6 gap-3">
                        {/* Client Categories Column */}
                        <div className="space-y-2">
                          <Label className="text-xs font-semibold">Client Categories</Label>
                          <ScrollArea className="min-h-[300px] max-h-[500px]">
                            <div className="space-y-2 pr-3">
                              {metadataLoading ? (
                                <div className="p-2 text-xs text-zinc-500">Loading...</div>
                              ) : metadataOptions.client_categories && metadataOptions.client_categories.length > 0 ? (
                                metadataOptions.client_categories.map((cat) => (
                                  <div key={cat} className="flex items-center space-x-2">
                                    <Checkbox
                                      id={`cat-${cat}`}
                                      checked={clientCategoriesFilter.includes(cat)}
                                      onCheckedChange={(checked) => {
                                        if (checked) {
                                          setClientCategoriesFilter([...clientCategoriesFilter, cat])
                                        } else {
                                          setClientCategoriesFilter(clientCategoriesFilter.filter(c => c !== cat))
                                        }
                                      }}
                                    />
                                    <label
                                      htmlFor={`cat-${cat}`}
                                      className="text-xs cursor-pointer leading-tight"
                                    >
                                      {cat}
                                    </label>
                                  </div>
                                ))
                              ) : (
                                <div className="p-2 text-xs text-zinc-500">No categories available</div>
                              )}
                            </div>
                          </ScrollArea>
                        </div>

                        {/* Study Types Column */}
                        <div className="space-y-2">
                          <Label className="text-xs font-semibold">Study Types</Label>
                          <ScrollArea className="min-h-[300px] max-h-[500px]">
                            <div className="space-y-2 pr-3">
                              {metadataLoading ? (
                                <div className="p-2 text-xs text-zinc-500">Loading...</div>
                              ) : metadataOptions.study_types && metadataOptions.study_types.length > 0 ? (
                                metadataOptions.study_types.map((type) => (
                                  <div key={type} className="flex items-center space-x-2">
                                    <Checkbox
                                      id={`type-${type}`}
                                      checked={studyTypesFilter.includes(type)}
                                      onCheckedChange={(checked) => {
                                        if (checked) {
                                          setStudyTypesFilter([...studyTypesFilter, type])
                                        } else {
                                          setStudyTypesFilter(studyTypesFilter.filter(t => t !== type))
                                        }
                                      }}
                                    />
                                    <label
                                      htmlFor={`type-${type}`}
                                      className="text-xs cursor-pointer leading-tight"
                                    >
                                      {type}
                                    </label>
                                  </div>
                                ))
                              ) : (
                                <div className="p-2 text-xs text-zinc-500">No study types available</div>
                              )}
                            </div>
                          </ScrollArea>
                        </div>

                        {/* Research Methodologies Column */}
                        <div className="space-y-2">
                          <Label className="text-xs font-semibold">Research Methodologies</Label>
                          <ScrollArea className="min-h-[300px] max-h-[500px]">
                            <div className="space-y-2 pr-3">
                              {metadataLoading ? (
                                <div className="p-2 text-xs text-zinc-500">Loading...</div>
                              ) : metadataOptions.research_methodologies && metadataOptions.research_methodologies.length > 0 ? (
                                metadataOptions.research_methodologies.map((meth) => (
                                  <div key={meth} className="flex items-center space-x-2">
                                    <Checkbox
                                      id={`meth-${meth}`}
                                      checked={researchMethodologiesFilter.includes(meth)}
                                      onCheckedChange={(checked) => {
                                        if (checked) {
                                          setResearchMethodologiesFilter([...researchMethodologiesFilter, meth])
                                        } else {
                                          setResearchMethodologiesFilter(researchMethodologiesFilter.filter(m => m !== meth))
                                        }
                                      }}
                                    />
                                    <label
                                      htmlFor={`meth-${meth}`}
                                      className="text-xs cursor-pointer leading-tight"
                                    >
                                      {meth}
                                    </label>
                                  </div>
                                ))
                              ) : (
                                <div className="p-2 text-xs text-zinc-500">No methodologies available</div>
                              )}
                            </div>
                          </ScrollArea>
                        </div>

                        {/* Consumer Segments Column */}
                        <div className="space-y-2">
                          <Label className="text-xs font-semibold">Consumer Segments</Label>
                          <ScrollArea className="min-h-[300px] max-h-[500px]">
                            <div className="space-y-2 pr-3">
                              {metadataLoading ? (
                                <div className="p-2 text-xs text-zinc-500">Loading...</div>
                              ) : metadataOptions.consumer_segments && metadataOptions.consumer_segments.length > 0 ? (
                                metadataOptions.consumer_segments.map((seg) => (
                                  <div key={seg} className="flex items-center space-x-2">
                                    <Checkbox
                                      id={`seg-${seg}`}
                                      checked={consumerSegmentsFilter.includes(seg)}
                                      onCheckedChange={(checked) => {
                                        if (checked) {
                                          setConsumerSegmentsFilter([...consumerSegmentsFilter, seg])
                                        } else {
                                          setConsumerSegmentsFilter(consumerSegmentsFilter.filter(s => s !== seg))
                                        }
                                      }}
                                    />
                                    <label
                                      htmlFor={`seg-${seg}`}
                                      className="text-xs cursor-pointer leading-tight"
                                    >
                                      {seg}
                                    </label>
                                  </div>
                                ))
                              ) : (
                                <div className="p-2 text-xs text-zinc-500">No segments available</div>
                              )}
                            </div>
                          </ScrollArea>
                        </div>

                        {/* Miscellaneous Tags Column */}
                        <div className="space-y-2">
                          <Label className="text-xs font-semibold">Miscellaneous Tags</Label>
                          <ScrollArea className="min-h-[300px] max-h-[500px]">
                            <div className="space-y-2 pr-3">
                              {metadataLoading ? (
                                <div className="p-2 text-xs text-zinc-500">Loading...</div>
                              ) : metadataOptions.miscellaneous_tags && metadataOptions.miscellaneous_tags.length > 0 ? (
                                metadataOptions.miscellaneous_tags.map((tag) => (
                                  <div key={tag} className="flex items-center space-x-2">
                                    <Checkbox
                                      id={`tag-${tag}`}
                                      checked={miscTagsFilter.includes(tag)}
                                      onCheckedChange={(checked) => {
                                        if (checked) {
                                          setMiscTagsFilter([...miscTagsFilter, tag])
                                        } else {
                                          setMiscTagsFilter(miscTagsFilter.filter(t => t !== tag))
                                        }
                                      }}
                                    />
                                    <label
                                      htmlFor={`tag-${tag}`}
                                      className="text-xs cursor-pointer leading-tight"
                                    >
                                      {tag}
                                    </label>
                                  </div>
                                ))
                              ) : (
                                <div className="p-2 text-xs text-zinc-500">No tags available</div>
                              )}
                            </div>
                          </ScrollArea>
                        </div>

                        {/* Study Regions Column */}
                        <div className="space-y-2">
                          <Label className="text-xs font-semibold">Study Regions</Label>
                          <ScrollArea className="min-h-[300px] max-h-[500px]">
                            <div className="space-y-2 pr-3">
                              {metadataLoading ? (
                                <div className="p-2 text-xs text-zinc-500">Loading...</div>
                              ) : metadataOptions.study_regions && metadataOptions.study_regions.length > 0 ? (
                                metadataOptions.study_regions.map((region) => (
                                  <div key={region} className="flex items-center space-x-2">
                                    <Checkbox
                                      id={`region-${region}`}
                                      checked={regionsFilter.includes(region)}
                                      onCheckedChange={(checked) => {
                                        if (checked) {
                                          setRegionsFilter([...regionsFilter, region])
                                        } else {
                                          setRegionsFilter(regionsFilter.filter(r => r !== region))
                                        }
                                      }}
                                    />
                                    <label
                                      htmlFor={`region-${region}`}
                                      className="text-xs cursor-pointer leading-tight"
                                    >
                                      {region}
                                    </label>
                                  </div>
                                ))
                              ) : (
                                <div className="p-2 text-xs text-zinc-500">No regions available</div>
                              )}
                            </div>
                          </ScrollArea>
                        </div>
                      </div>
                    </div>
                  </PopoverContent>
                </Popover>
              </div>


              {/* Year Range Column */}
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Year Range</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    placeholder="From"
                    value={yearFrom}
                    onChange={(e) => setYearFrom(e.target.value)}
                    className="h-9 text-sm"
                  />
                  <Input
                    type="number"
                    placeholder="To"
                    value={yearTo}
                    onChange={(e) => setYearTo(e.target.value)}
                    className="h-9 text-sm"
                  />
                </div>
              </div>


              
              {/* Clear Filters Button Column */}
              <div className="flex flex-col justify-end items-end">
                {hasActiveFilters && (
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleClear}
                    className="h-9 text-white"
                  >
                    <X className="h-3.5 w-3.5 mr-1 text-white" />
                    Clear All Filters
                  </Button>
                )}
              </div>
            </div>

            
            
              {/* Selected Count */}
              <div className="flex items-center justify-between text-sm pt-1">
                <div className="text-zinc-600 dark:text-zinc-400">
                  {selectedDocuments.size} of {documents.length} documents selected
                </div>
                {filteredDocuments.length < documents.length && (
                  <div className="text-zinc-600 dark:text-zinc-400">
                    Showing {filteredDocuments.length} filtered documents
                  </div>
                )}
              </div>
              
              {/* Table Section with Horizontal Scroll */}
              <div className="border-t pt-4 -mx-6 px-6">
                <div className="overflow-x-auto w-full">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-12 gap-3">
                <div className="animate-spin h-8 w-8 border-4 border-zinc-300 border-t-zinc-900 rounded-full dark:border-zinc-700 dark:border-t-zinc-100"></div>
                <div className="text-sm text-zinc-500">Loading documents...</div>
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center py-12 gap-2">
                <div className="text-sm text-red-500">Error loading documents</div>
                <div className="text-xs text-zinc-500">{error.message}</div>
                <div className="text-xs text-zinc-400 mt-2">
                  Make sure the API server is running and the /documents endpoint is accessible.
                </div>
              </div>
            ) : documents.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 gap-2">
                <div className="text-sm text-zinc-500">No documents in database</div>
                <div className="text-xs text-zinc-400">
                  Upload some documents first to use the filter feature.
                </div>
              </div>
            ) : filteredDocuments.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 gap-2">
                <div className="text-sm text-zinc-500">No documents match your filters</div>
                <div className="text-xs text-zinc-400">
                  Try adjusting your search or filter criteria.
                </div>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="sticky left-0 bg-white dark:bg-zinc-950 z-10 w-12 min-w-[48px]">
                      <Checkbox
                        checked={allSelected}
                        onCheckedChange={handleSelectAll}
                        aria-label="Select all"
                        className={someSelected ? "data-[state=checked]:bg-zinc-400" : ""}
                      />
                    </TableHead>
                    <TableHead className="min-w-[200px]">File Name</TableHead>
                    <TableHead className="min-w-[200px]">Title</TableHead>
                    <TableHead className="min-w-[150px]">Year</TableHead>
                    <TableHead className="min-w-[150px]">Region</TableHead>
                    <TableHead className="min-w-[200px]">Client Categories</TableHead>
                    <TableHead className="min-w-[200px]">Study Types</TableHead>
                    <TableHead className="min-w-[200px]">Research Methodologies</TableHead>
                    <TableHead className="min-w-[200px]">Consumer Segments</TableHead>
                    <TableHead className="min-w-[200px]">Miscellaneous Tags</TableHead>
                    <TableHead className="min-w-[100px]">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDocuments.map((doc) => (
                    <TableRow key={doc.id}>
                      <TableCell className="sticky left-0 bg-white dark:bg-zinc-950 z-10">
                        <Checkbox
                          checked={selectedDocuments.has(doc.id)}
                          onCheckedChange={() => handleSelectDocument(doc.id)}
                          aria-label={`Select ${doc.file_name}`}
                        />
                      </TableCell>
                      <TableCell className="font-medium min-w-[200px]">
                        <div className="max-w-[200px] truncate" title={doc.file_name}>
                          {doc.file_name}
                        </div>
                      </TableCell>
                      <TableCell className="min-w-[200px]">
                        <div className="max-w-[200px] truncate" title={doc.anonymized_title}>
                          {doc.anonymized_title || '-'}
                        </div>
                      </TableCell>
                      <TableCell className="min-w-[150px]">{doc.year_of_study || '-'}</TableCell>
                      <TableCell className="min-w-[150px]">{doc.study_region || '-'}</TableCell>
                      <TableCell className="min-w-[200px]">
                        <div className="flex gap-1 flex-wrap">
                          {doc.client_categories && doc.client_categories.length > 0 ? (
                            doc.client_categories.map((cat, idx) => (
                              <Badge key={idx} variant="secondary" className="text-xs">
                                {cat}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-xs text-zinc-400">-</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="min-w-[200px]">
                        <div className="flex gap-1 flex-wrap">
                          {doc.study_types && doc.study_types.length > 0 ? (
                            doc.study_types.map((type, idx) => (
                              <Badge key={idx} variant="outline" className="text-xs">
                                {type}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-xs text-zinc-400">-</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="min-w-[200px]">
                        <div className="flex gap-1 flex-wrap">
                          {doc.research_methodologies && doc.research_methodologies.length > 0 ? (
                            doc.research_methodologies.map((meth, idx) => (
                              <Badge key={idx} variant="outline" className="text-xs">
                                {meth}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-xs text-zinc-400">-</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="min-w-[200px]">
                        <div className="flex gap-1 flex-wrap">
                          {doc.consumer_segments && doc.consumer_segments.length > 0 ? (
                            doc.consumer_segments.map((seg, idx) => (
                              <Badge key={idx} variant="outline" className="text-xs">
                                {seg}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-xs text-zinc-400">-</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="min-w-[200px]">
                        <div className="flex gap-1 flex-wrap">
                          {doc.miscellaneous_tags && doc.miscellaneous_tags.length > 0 ? (
                            doc.miscellaneous_tags.map((tag, idx) => (
                              <Badge key={idx} variant="outline" className="text-xs">
                                {tag}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-xs text-zinc-400">-</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="min-w-[100px]">
                        <Badge variant="outline" className="text-xs">
                          {doc.status || 'N/A'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <DialogFooter className="px-6 py-4 border-t flex-shrink-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleApply} disabled={selectedDocuments.size === 0}>
            Apply Filters ({selectedDocuments.size})
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

