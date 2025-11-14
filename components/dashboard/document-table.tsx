"use client"

import { useState, useMemo } from "react"
import {
  useReactTable,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
  type ColumnFiltersState,
  type Column,
  type Row,
} from "@tanstack/react-table"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

import {
  Edit2,
  Trash2,
  FileText,
  Search,
  Filter,
  X,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
} from "lucide-react"
import type { Document } from "@/lib/hooks/api"
import { formatDate } from "@/lib/utils"
import { useFilterOptions } from "@/lib/hooks/api"
import {
  MultiSelect,
  MultiSelectTrigger,
  MultiSelectValue,
  MultiSelectContent,
  MultiSelectItem,
} from "@/components/ui/multi-select"

interface DocumentTableProps {
  documents: Document[]
  isLoading: boolean
  onEdit: (document: Document) => void
  onDelete: (document: Document) => void
  isAdmin: boolean
}

export function DocumentTable({
  documents,
  isLoading,
  onEdit,
  onDelete,
  isAdmin,
}: DocumentTableProps) {
  const [sorting, setSorting] = useState<SortingState>([])
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [globalFilter, setGlobalFilter] = useState("")
  const [filterDropdownOpen, setFilterDropdownOpen] = useState(false)

  // Metadata filter states
  const [clientCategoriesFilter, setClientCategoriesFilter] = useState<string[]>([])
  const [studyTypesFilter, setStudyTypesFilter] = useState<string[]>([])
  const [researchMethodologiesFilter, setResearchMethodologiesFilter] = useState<string[]>([])
  const [consumerSegmentsFilter, setConsumerSegmentsFilter] = useState<string[]>([])
  const [miscTagsFilter, setMiscTagsFilter] = useState<string[]>([])
  const [regionsFilter, setRegionsFilter] = useState<string[]>([])
  const [statusFilter, setStatusFilter] = useState<string[]>([])
  const [yearFrom, setYearFrom] = useState("")
  const [yearTo, setYearTo] = useState("")

  const { options: metadataOptions, isLoading: metadataLoading } = useFilterOptions()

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

  // Filter documents based on metadata filters
  const filteredDocuments = useMemo(() => {
    return documents.filter((doc) => {
      // Client categories filter
      const matchesCategories = clientCategoriesFilter.length === 0 ||
        (doc.client_categories &&
          clientCategoriesFilter.some((cat) => doc.client_categories?.includes(cat)))

      // Study types filter
      const matchesStudyTypes = studyTypesFilter.length === 0 ||
        (doc.study_types &&
          studyTypesFilter.some((type) => doc.study_types?.includes(type)))

      // Research methodologies filter
      const matchesMethodologies = researchMethodologiesFilter.length === 0 ||
        (doc.research_methodologies &&
          researchMethodologiesFilter.some((meth) => doc.research_methodologies?.includes(meth)))

      // Consumer segments filter
      const matchesSegments = consumerSegmentsFilter.length === 0 ||
        (doc.consumer_segments &&
          consumerSegmentsFilter.some((seg) => doc.consumer_segments?.includes(seg)))

      // Miscellaneous tags filter
      const matchesTags = miscTagsFilter.length === 0 ||
        (doc.miscellaneous_tags &&
          miscTagsFilter.some((tag) => doc.miscellaneous_tags?.includes(tag)))

      // Region filter
      const matchesRegions = regionsFilter.length === 0 ||
        (doc.study_region && regionsFilter.includes(doc.study_region))

      // Status filter
      const matchesStatus = statusFilter.length === 0 ||
        statusFilter.includes(doc.status)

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

      return (
        matchesCategories &&
        matchesStudyTypes &&
        matchesMethodologies &&
        matchesSegments &&
        matchesTags &&
        matchesRegions &&
        matchesStatus &&
        matchesYear
      )
    })
  }, [
    documents,
    clientCategoriesFilter,
    studyTypesFilter,
    researchMethodologiesFilter,
    consumerSegmentsFilter,
    miscTagsFilter,
    regionsFilter,
    statusFilter,
    yearFrom,
    yearTo,
  ])

  const columns = useMemo<ColumnDef<Document>[]>(
    () => [
      {
        accessorKey: "anonymized_title",
        header: ({ column }) => (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="h-8 px-2"
          >
            Title
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        ),
        cell: ({ row }) => {
          const doc = row.original
          return (
            <div className="max-w-[300px]">
              <div className="font-medium truncate">
                {doc.anonymized_title || doc.file_name}
              </div>
              {doc.document_description && (
                <div className="text-sm text-muted-foreground truncate mt-1">
                  {doc.document_description}
                </div>
              )}
            </div>
          )
        },
      },
      {
        accessorKey: "file_name",
        header: ({ column }) => (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="h-8 px-2"
          >
            File
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        ),
        cell: ({ row }) => {
          const doc = row.original
          return (
            <div className="flex flex-col gap-1">
              <span className="text-sm">{doc.file_name}</span>
              {doc.file_type && (
                <Badge variant="outline" className="w-fit text-xs">
                  {doc.file_type.toUpperCase()}
                </Badge>
              )}
            </div>
          )
        },
      },
      ...(isAdmin
        ? [
            {
              accessorKey: "creator_name",
              header: ({ column }: { column: Column<Document> }) => (
                <Button
                  variant="ghost"
                  onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
                  className="h-8 px-2"
                >
                  Created By
                  <ArrowUpDown className="ml-2 h-4 w-4" />
                </Button>
              ),
              cell: ({ row }: { row: Row<Document> }) => {
                const doc = row.original as Document
                return (
                  <div className="flex flex-col gap-1">
                    <span className="text-sm">{doc.creator_name || "Unknown"}</span>
                    {doc.creator_email && (
                      <span className="text-xs text-muted-foreground">
                        {doc.creator_email}
                      </span>
                    )}
                  </div>
                )
              },
            },
          ]
        : []),
      {
        accessorKey: "status",
        header: ({ column }) => (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="h-8 px-2"
          >
            Status
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        ),
        cell: ({ row }) => {
          const status = row.getValue("status") as string
          return (
            <Badge variant={getStatusBadgeVariant(status)}>{status}</Badge>
          )
        },
      },
      {
        accessorKey: "file_size",
        header: ({ column }) => (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="h-8 px-2"
          >
            Size
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        ),
        cell: ({ row }) => {
          const size = row.getValue("file_size") as number | null
          return <span className="text-sm">{formatFileSize(size)}</span>
        },
      },
      {
        accessorKey: "total_chunks",
        header: ({ column }) => (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="h-8 px-2"
          >
            Chunks
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        ),
        cell: ({ row }) => {
          return <span className="text-sm">{row.getValue("total_chunks")}</span>
        },
      },
      {
        accessorKey: "year_of_study",
        header: "Year",
        cell: ({ row }) => {
          return <span className="text-sm">{row.getValue("year_of_study") || "-"}</span>
        },
      },
      {
        accessorKey: "study_region",
        header: "Region",
        cell: ({ row }) => {
          return <span className="text-sm">{row.getValue("study_region") || "-"}</span>
        },
      },
      {
        accessorKey: "client_categories",
        header: "Client Categories",
        cell: ({ row }) => {
          const categories = row.getValue("client_categories") as string[] | undefined
          return (
            <div className="flex gap-1 flex-wrap max-w-[200px]">
              {categories && categories.length > 0 ? (
                categories.map((cat, idx) => (
                  <Badge key={idx} variant="secondary" className="text-xs">
                    {cat}
                  </Badge>
                ))
              ) : (
                <span className="text-xs text-muted-foreground">-</span>
              )}
            </div>
          )
        },
      },
      {
        accessorKey: "study_types",
        header: "Study Types",
        cell: ({ row }) => {
          const types = row.getValue("study_types") as string[] | undefined
          return (
            <div className="flex gap-1 flex-wrap max-w-[200px]">
              {types && types.length > 0 ? (
                types.map((type, idx) => (
                  <Badge key={idx} variant="outline" className="text-xs">
                    {type}
                  </Badge>
                ))
              ) : (
                <span className="text-xs text-muted-foreground">-</span>
              )}
            </div>
          )
        },
      },
      {
        accessorKey: "research_methodologies",
        header: "Methodologies",
        cell: ({ row }) => {
          const methods = row.getValue("research_methodologies") as string[] | undefined
          return (
            <div className="flex gap-1 flex-wrap max-w-[200px]">
              {methods && methods.length > 0 ? (
                methods.map((meth, idx) => (
                  <Badge key={idx} variant="outline" className="text-xs">
                    {meth}
                  </Badge>
                ))
              ) : (
                <span className="text-xs text-muted-foreground">-</span>
              )}
            </div>
          )
        },
      },
      {
        accessorKey: "created_at",
        header: ({ column }) => (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="h-8 px-2"
          >
            Created
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        ),
        cell: ({ row }) => {
          const doc = row.original
          return (
            <div className="flex flex-col gap-1">
              <span className="text-sm">{formatDate(doc.created_at)}</span>
              {doc.updated_at !== doc.created_at && (
                <span className="text-xs text-muted-foreground">
                  Updated: {formatDate(doc.updated_at)}
                </span>
              )}
            </div>
          )
        },
      },
      {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => {
          const doc = row.original
          return (
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onEdit(doc)}
                title="Edit metadata"
              >
                <Edit2 className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onDelete(doc)}
                className="text-destructive hover:text-destructive"
                title="Delete document"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          )
        },
      },
    ],
    [isAdmin, onEdit, onDelete]
  )

  const table = useReactTable({
    data: filteredDocuments,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    globalFilterFn: (row, columnId, filterValue) => {
      const doc = row.original
      const search = filterValue.toLowerCase()
      return (
        doc.file_name?.toLowerCase().includes(search) ||
        doc.anonymized_title?.toLowerCase().includes(search) ||
        doc.document_description?.toLowerCase().includes(search) ||
        doc.creator_name?.toLowerCase().includes(search) ||
        doc.creator_email?.toLowerCase().includes(search) ||
        false
      )
    },
    state: {
      sorting,
      columnFilters,
      globalFilter,
    },
    initialState: {
      pagination: {
        pageSize: 10,
      },
    },
  })

  const handleClearFilters = () => {
    setClientCategoriesFilter([])
    setStudyTypesFilter([])
    setResearchMethodologiesFilter([])
    setConsumerSegmentsFilter([])
    setMiscTagsFilter([])
    setRegionsFilter([])
    setStatusFilter([])
    setYearFrom("")
    setYearTo("")
    setGlobalFilter("")
  }

  const activeFilterCount =
    clientCategoriesFilter.length +
    studyTypesFilter.length +
    researchMethodologiesFilter.length +
    consumerSegmentsFilter.length +
    miscTagsFilter.length +
    regionsFilter.length +
    statusFilter.length +
    (yearFrom ? 1 : 0) +
    (yearTo ? 1 : 0)

  const hasActiveFilters = activeFilterCount > 0 || globalFilter.length > 0

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    )
  }

  if (documents.length === 0) {
    return (
      <div className="text-center py-12">
        <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
        <p className="text-muted-foreground">No documents found</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Filters and Search */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="relative flex-1 max-w-md w-full">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search documents..."
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            className="pl-10"
          />
        </div>

        <div className="flex items-center gap-2">
          <Popover open={filterDropdownOpen} onOpenChange={setFilterDropdownOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" className="h-9">
                <Filter className="h-4 w-4 mr-2" />
                Filters
                {activeFilterCount > 0 && (
                  <Badge variant="secondary" className="ml-2">
                    {activeFilterCount}
                  </Badge>
                )}
                <ChevronDown className="h-4 w-4 ml-2 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className=" w-[95vw] mx-4 p-4 max-h-[600px] overflow-y-auto" align="end">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold">Metadata Filters</h3>
                  {hasActiveFilters && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleClearFilters}
                      className="h-8"
                    >
                      <X className="h-3.5 w-3.5 mr-1" />
                      Clear All
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-6 gap-3">
                  {/* Client Categories */}
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold">Client Categories</Label>
                    <MultiSelect
                      values={clientCategoriesFilter}
                      onValuesChange={setClientCategoriesFilter}
                    >
                      <MultiSelectTrigger className="w-full h-9">
                        <MultiSelectValue placeholder="Select..." />
                      </MultiSelectTrigger>
                      <MultiSelectContent>
                        {metadataOptions.client_categories.map((cat) => (
                          <MultiSelectItem key={cat} value={cat}>
                            {cat}
                          </MultiSelectItem>
                        ))}
                      </MultiSelectContent>
                    </MultiSelect>
                  </div>

                  {/* Study Types */}
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold">Study Types</Label>
                    <MultiSelect
                      values={studyTypesFilter}
                      onValuesChange={setStudyTypesFilter}
                    >
                      <MultiSelectTrigger className="w-full h-9">
                        <MultiSelectValue placeholder="Select..." />
                      </MultiSelectTrigger>
                      <MultiSelectContent>
                        {metadataOptions.study_types.map((type) => (
                          <MultiSelectItem key={type} value={type}>
                            {type}
                          </MultiSelectItem>
                        ))}
                      </MultiSelectContent>
                    </MultiSelect>
                  </div>

                  {/* Research Methodologies */}
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold">Methodologies</Label>
                    <MultiSelect
                      values={researchMethodologiesFilter}
                      onValuesChange={setResearchMethodologiesFilter}
                    >
                      <MultiSelectTrigger className="w-full h-9">
                        <MultiSelectValue placeholder="Select..." />
                      </MultiSelectTrigger>
                      <MultiSelectContent>
                        {metadataOptions.research_methodologies.map((meth) => (
                          <MultiSelectItem key={meth} value={meth}>
                            {meth}
                          </MultiSelectItem>
                        ))}
                      </MultiSelectContent>
                    </MultiSelect>
                  </div>

                  {/* Consumer Segments */}
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold">Segments</Label>
                    <MultiSelect
                      values={consumerSegmentsFilter}
                      onValuesChange={setConsumerSegmentsFilter}
                    >
                      <MultiSelectTrigger className="w-full h-9">
                        <MultiSelectValue placeholder="Select..." />
                      </MultiSelectTrigger>
                      <MultiSelectContent>
                        {metadataOptions.consumer_segments.map((seg) => (
                          <MultiSelectItem key={seg} value={seg}>
                            {seg}
                          </MultiSelectItem>
                        ))}
                      </MultiSelectContent>
                    </MultiSelect>
                  </div>

                  {/* Miscellaneous Tags */}
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold">Tags</Label>
                    <MultiSelect
                      values={miscTagsFilter}
                      onValuesChange={setMiscTagsFilter}
                    >
                      <MultiSelectTrigger className="w-full h-9">
                        <MultiSelectValue placeholder="Select..." />
                      </MultiSelectTrigger>
                      <MultiSelectContent>
                        {metadataOptions.miscellaneous_tags.map((tag) => (
                          <MultiSelectItem key={tag} value={tag}>
                            {tag}
                          </MultiSelectItem>
                        ))}
                      </MultiSelectContent>
                    </MultiSelect>
                  </div>

                  {/* Study Regions */}
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold">Regions</Label>
                    <MultiSelect
                      values={regionsFilter}
                      onValuesChange={setRegionsFilter}
                    >
                      <MultiSelectTrigger className="w-full h-9">
                        <MultiSelectValue placeholder="Select..." />
                      </MultiSelectTrigger>
                      <MultiSelectContent>
                        {metadataOptions.study_regions.map((region) => (
                          <MultiSelectItem key={region} value={region}>
                            {region}
                          </MultiSelectItem>
                        ))}
                      </MultiSelectContent>
                    </MultiSelect>
                  </div>
                </div>

                {/* Status and Year Range */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold">Status</Label>
                    <MultiSelect
                      values={statusFilter}
                      onValuesChange={setStatusFilter}
                    >
                      <MultiSelectTrigger className="w-full h-9">
                        <MultiSelectValue placeholder="Select..." />
                      </MultiSelectTrigger>
                      <MultiSelectContent>
                        {["processed", "processing", "uploaded", "failed"].map((status) => (
                          <MultiSelectItem key={status} value={status}>
                            {status.charAt(0).toUpperCase() + status.slice(1)}
                          </MultiSelectItem>
                        ))}
                      </MultiSelectContent>
                    </MultiSelect>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-semibold">Year From</Label>
                    <Input
                      type="number"
                      placeholder="From"
                      value={yearFrom}
                      onChange={(e) => setYearFrom(e.target.value)}
                      className="h-9"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-semibold">Year To</Label>
                    <Input
                      type="number"
                      placeholder="To"
                      value={yearTo}
                      onChange={(e) => setYearTo(e.target.value)}
                      className="h-9"
                    />
                  </div>
                </div>
              </div>
            </PopoverContent>
          </Popover>

          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={handleClearFilters} className="h-9">
              <X className="h-4 w-4 mr-1" />
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Results Count */}
      <div className="text-sm text-muted-foreground">
        Showing {table.getFilteredRowModel().rows.length} of {documents.length} document
        {documents.length !== 1 ? "s" : ""}
        {hasActiveFilters && " (filtered)"}
      </div>

      {/* Table */}
      <div className="rounded-md border overflow-x-auto">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center">
                  No results found.
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <div className="text-sm text-muted-foreground">
          Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount()}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
