"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useSession } from "@/lib/auth-client"
import { Search, FileText, Loader2 } from "lucide-react"
import { toast } from "sonner"
import AuthButton from "@/components/auth/auth-button"
import {
  useDocuments,
  useUpdateDocument,
  useDeleteDocument,
  type Document,
  type UpdateDocumentRequest,
} from "@/lib/hooks/api"
import { DocumentTable } from "./components/document-table"
import { EditDocumentDialog } from "./components/edit-document-dialog"
import { DeleteDocumentDialog } from "./components/delete-document-dialog"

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
  const [searchQuery, setSearchQuery] = useState("")
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [selectedDocument, setSelectedDocument] = useState<Document | null>(null)

  // TanStack Query hooks
  const { data: documentsResponse, isLoading, error } = useDocuments()
  const updateDocumentMutation = useUpdateDocument()
  const deleteDocumentMutation = useDeleteDocument()

  const documents = documentsResponse?.documents || []

  // Filter documents based on search query
  const filteredDocuments = documents.filter((doc) => {
    if (!searchQuery) return true
    const query = searchQuery.toLowerCase()
    return (
      doc.file_name?.toLowerCase().includes(query) ||
      doc.anonymized_title?.toLowerCase().includes(query) ||
      doc.document_description?.toLowerCase().includes(query) ||
      doc.creator_name?.toLowerCase().includes(query) ||
      doc.creator_email?.toLowerCase().includes(query)
    )
  })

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
    } catch (error: any) {
      console.error("Error updating document:", error)
      toast.error(error?.message || "Failed to update document")
    }
  }

  const handleDeleteConfirm = async () => {
    if (!selectedDocument) return

    try {
      await deleteDocumentMutation.mutateAsync(selectedDocument.id)
      toast.success("Document deleted successfully")
      setIsDeleteDialogOpen(false)
      setSelectedDocument(null)
    } catch (error: any) {
      console.error("Error deleting document:", error)
      toast.error(error?.message || "Failed to delete document")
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
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-2xl font-medium tracking-tight flex items-center gap-2">
              <FileText className="h-6 w-6" />
              Document Management
            </h1>
            <p className="text-muted-foreground mt-1">
              {isAdmin
                ? "Manage all documents in the system"
                : "View and manage your documents"}
            </p>
          </div>
          <AuthButton />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Documents</CardTitle>
            <CardDescription>
              {isAdmin
                ? "All documents uploaded to the system"
                : "Documents you have uploaded"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search documents by title, file name, or creator..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            <DocumentTable
              documents={filteredDocuments}
              isLoading={isLoading}
              onEdit={handleEdit}
              onDelete={handleDelete}
              isAdmin={isAdmin}
            />

            {!isLoading && filteredDocuments.length > 0 && (
              <div className="mt-4 text-sm text-muted-foreground">
                Showing {filteredDocuments.length} of {documents.length} document
                {documents.length !== 1 ? "s" : ""}
                {searchQuery && ` matching "${searchQuery}"`}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Edit Document Dialog */}
      <EditDocumentDialog
        document={selectedDocument}
        open={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        onUpdate={handleUpdate}
        isLoading={updateDocumentMutation.isPending}
      />

      {/* Delete Document Dialog */}
      <DeleteDocumentDialog
        document={selectedDocument}
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        onDelete={handleDeleteConfirm}
        isLoading={deleteDocumentMutation.isPending}
      />
    </div>
  )
}

