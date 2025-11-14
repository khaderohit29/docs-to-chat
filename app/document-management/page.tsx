"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { useSession } from "@/lib/auth-client"
import { FileText, Loader2, AlertTriangle, RefreshCw } from "lucide-react"
import { toast } from "sonner"
import AuthButton from "@/components/auth/auth-button"
import {
  useDocuments,
  useUpdateDocument,
  useDeleteDocument,
  type Document,
  type UpdateDocumentRequest,
} from "@/lib/hooks/api"
import { DocumentTable } from "../../components/dashboard/document-table"
import { DocumentMetrics } from "../../components/dashboard/document-metrics"
import { EditDocumentDialog } from "../../components/dashboard/edit-document-dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

const hasAdminRole = (role: string | string[] | undefined) => {
  if (!role) return false
  if (Array.isArray(role)) {
    return role.includes("admin")
  }
  return role === "admin"
}

export default function DocumentManagementPage() {
  const { data: session } = useSession()
  const isAdmin = hasAdminRole(session?.user?.role as string | string[] | undefined)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [selectedDocument, setSelectedDocument] = useState<Document | null>(null)

  // TanStack Query hooks
  const { data: documentsResponse, isLoading, error, refetch: refetchDocuments } = useDocuments()
  const updateDocumentMutation = useUpdateDocument()
  const deleteDocumentMutation = useDeleteDocument()

  const documents = documentsResponse?.documents || []

  const handleEdit = (document: Document) => {
    setSelectedDocument(document)
    setIsEditDialogOpen(true)
  }

  const handleDelete = (document: Document) => {
    setSelectedDocument(document)
    setIsDeleteDialogOpen(true)
  }

  const handleUpdate = async (request: UpdateDocumentRequest) => {
    try {
      await updateDocumentMutation.mutateAsync(request)
      toast.success("Document updated successfully")
      setIsEditDialogOpen(false)
      setSelectedDocument(null)
    } catch (error: unknown) {
      console.error("Error updating document:", error)
      const errorMessage = error instanceof Error ? error.message : "Failed to update document";
      toast.error(errorMessage)
    }
  }

  const handleDeleteConfirm = async () => {
    if (!selectedDocument) return

    try {
      await deleteDocumentMutation.mutateAsync(selectedDocument.id)
      toast.success("Document deleted successfully")
      setIsDeleteDialogOpen(false)
      setSelectedDocument(null)
    } catch (error: unknown) {
      console.error("Error deleting document:", error)
      const errorMessage = error instanceof Error ? error.message : "Failed to delete document";
      toast.error(errorMessage)
    }
  }

  if (!session?.user) {
    return (
      <div className="container mx-auto px-4 py-16">
        <Card>
          <CardHeader>
            <CardTitle>Access Denied</CardTitle>
            <CardDescription>You need to be logged in to access this page.</CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  if (error) {
    return (
      <div className="container mx-auto px-4 py-16">
        <Card>
          <CardHeader>
            <CardTitle>Error</CardTitle>
            <CardDescription>
              {error.message || "Failed to load documents"}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      {/* Header */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-2xl font-medium tracking-tight flex items-center gap-2">
              <FileText className="h-8 w-8" />
              Document Management Dashboard
            </h1>
            <p className="text-muted-foreground mt-2">
              {isAdmin
                ? "Comprehensive overview and management of all documents in the system"
                : "View and manage your documents with detailed insights"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => {
                refetchDocuments()
                toast.success("Refreshing documents...")
              }}
              disabled={isLoading}
              title="Refresh documents"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            </Button>
            <AuthButton />
          </div>
        </div>
      </div>

      {/* Document Metrics */}
      {!isLoading && (
        <DocumentMetrics documents={documents} isAdmin={isAdmin} />
      )}

      {/* Documents Table Section */}
      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Documents</CardTitle>
          <CardDescription>
            {isAdmin
              ? "All documents uploaded to the system with advanced filtering and sorting"
              : "Your documents with complete metadata and filtering capabilities"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DocumentTable
            documents={documents}
            isLoading={isLoading}
            onEdit={handleEdit}
            onDelete={handleDelete}
            isAdmin={isAdmin}
          />
        </CardContent>
      </Card>

      {/* Edit Document Dialog */}
      <EditDocumentDialog
        document={selectedDocument}
        open={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        onUpdate={handleUpdate}
        isLoading={updateDocumentMutation.isPending}
      />

      {/* Delete Document Dialog */}
      <AlertDialog
        open={isDeleteDialogOpen}
        onOpenChange={(open) => {
          // Prevent closing the dialog while deletion is in progress
          if (!deleteDocumentMutation.isPending) {
            setIsDeleteDialogOpen(open)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Delete Document
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this document? This action cannot be
              undone. All associated chunks will also be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {selectedDocument && (
            <div className="py-4">
              <div className="rounded-lg border p-4 bg-muted/50">
                <div className="font-medium">
                  {selectedDocument.anonymized_title || selectedDocument.file_name}
                </div>
                <div className="text-sm text-muted-foreground mt-1">
                  {selectedDocument.file_name}
                </div>
                {selectedDocument.total_chunks > 0 && (
                  <div className="text-sm text-muted-foreground mt-2">
                    This will also delete {selectedDocument.total_chunks} associated chunk
                    {selectedDocument.total_chunks !== 1 ? "s" : ""}.
                  </div>
                )}
              </div>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteDocumentMutation.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              disabled={deleteDocumentMutation.isPending || !selectedDocument}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {deleteDocumentMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete Document"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
