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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Loader2 } from "lucide-react"
import type { Document, UpdateDocumentRequest } from "@/lib/hooks/api"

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
  const [formData, setFormData] = useState({
    anonymized_title: "",
    year_of_study: "",
    study_region: "",
    document_description: "",
  })

  useEffect(() => {
    if (document) {
      setFormData({
        anonymized_title: document.anonymized_title || "",
        year_of_study: document.year_of_study || "",
        study_region: document.study_region || "",
        document_description: document.document_description || "",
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
      document_description: formData.document_description || null,
    })
  }

  if (!document) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Document Metadata</DialogTitle>
          <DialogDescription>
            Update the metadata for "{document.file_name}"
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="title">Title</Label>
              <Input
                id="title"
                placeholder="Document title"
                value={formData.anonymized_title}
                onChange={(e) =>
                  setFormData({ ...formData, anonymized_title: e.target.value })
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="year">Year of Study</Label>
                <Input
                  id="year"
                  placeholder="e.g., 2023"
                  value={formData.year_of_study}
                  onChange={(e) =>
                    setFormData({ ...formData, year_of_study: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="region">Study Region</Label>
                <Input
                  id="region"
                  placeholder="e.g., North America"
                  value={formData.study_region}
                  onChange={(e) =>
                    setFormData({ ...formData, study_region: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="description">Description</Label>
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
            <div className="rounded-lg border p-4 bg-muted/50">
              <div className="text-sm font-medium mb-2">Additional Metadata</div>
              <div className="grid grid-cols-2 gap-2 text-sm text-muted-foreground">
                <div>
                  <span className="font-medium">Client Categories:</span>{" "}
                  {document.client_categories?.length || 0}
                </div>
                <div>
                  <span className="font-medium">Study Types:</span>{" "}
                  {document.study_types?.length || 0}
                </div>
                <div>
                  <span className="font-medium">Methodologies:</span>{" "}
                  {document.research_methodologies?.length || 0}
                </div>
                <div>
                  <span className="font-medium">Segments:</span>{" "}
                  {document.consumer_segments?.length || 0}
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Updating...
                </>
              ) : (
                "Update Document"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

