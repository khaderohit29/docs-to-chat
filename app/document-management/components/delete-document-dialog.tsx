"use client"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Loader2, AlertTriangle } from "lucide-react"
import type { Document } from "@/lib/hooks/api"

interface DeleteDocumentDialogProps {
  document: Document | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onDelete: () => void
  isLoading: boolean
}

export function DeleteDocumentDialog({
  document,
  open,
  onOpenChange,
  onDelete,
  isLoading,
}: DeleteDocumentDialogProps) {
  if (!document) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            Delete Document
          </DialogTitle>
          <DialogDescription>
            Are you sure you want to delete this document? This action cannot be
            undone. All associated chunks will also be deleted.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4">
          <div className="rounded-lg border p-4 bg-muted/50">
            <div className="font-medium">{document.anonymized_title || document.file_name}</div>
            <div className="text-sm text-muted-foreground mt-1">
              {document.file_name}
            </div>
            {document.total_chunks > 0 && (
              <div className="text-sm text-muted-foreground mt-2">
                This will also delete {document.total_chunks} associated chunk
                {document.total_chunks !== 1 ? "s" : ""}.
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={onDelete}
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Deleting...
              </>
            ) : (
              "Delete Document"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

