"use client"

import { useState } from "react"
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
import { Edit2, Trash2, FileText } from "lucide-react"
import type { Document } from "@/lib/hooks/api"
import { formatDate } from "@/lib/utils"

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
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Title</TableHead>
            <TableHead>File</TableHead>
            {isAdmin && <TableHead>Created By</TableHead>}
            <TableHead>Status</TableHead>
            <TableHead>Size</TableHead>
            <TableHead>Chunks</TableHead>
            <TableHead>Created</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {documents.map((document) => (
            <TableRow key={document.id}>
              <TableCell>
                <div className="max-w-[300px]">
                  <div className="font-medium truncate">
                    {document.anonymized_title || document.file_name}
                  </div>
                  {document.document_description && (
                    <div className="text-sm text-muted-foreground truncate mt-1">
                      {document.document_description}
                    </div>
                  )}
                </div>
              </TableCell>
              <TableCell>
                <div className="flex flex-col gap-1">
                  <span className="text-sm">{document.file_name}</span>
                  {document.file_type && (
                    <Badge variant="outline" className="w-fit text-xs">
                      {document.file_type.toUpperCase()}
                    </Badge>
                  )}
                </div>
              </TableCell>
              {isAdmin && (
                <TableCell>
                  <div className="flex flex-col gap-1">
                    <span className="text-sm">
                      {document.creator_name || "Unknown"}
                    </span>
                    {document.creator_email && (
                      <span className="text-xs text-muted-foreground">
                        {document.creator_email}
                      </span>
                    )}
                  </div>
                </TableCell>
              )}
              <TableCell>
                <Badge variant={getStatusBadgeVariant(document.status)}>
                  {document.status}
                </Badge>
              </TableCell>
              <TableCell>
                <span className="text-sm">{formatFileSize(document.file_size)}</span>
              </TableCell>
              <TableCell>
                <span className="text-sm">{document.total_chunks}</span>
              </TableCell>
              <TableCell>
                <div className="flex flex-col gap-1">
                  <span className="text-sm">{formatDate(document.created_at)}</span>
                  {document.updated_at !== document.created_at && (
                    <span className="text-xs text-muted-foreground">
                      Updated: {formatDate(document.updated_at)}
                    </span>
                  )}
                </div>
              </TableCell>
              <TableCell className="text-right">
                <div className="flex items-center justify-end gap-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onEdit(document)}
                    title="Edit metadata"
                  >
                    <Edit2 className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onDelete(document)}
                    className="text-destructive hover:text-destructive"
                    title="Delete document"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

