"use client"

import { Button } from "@/components/ui/button"

export function DescriptionStatus({
  fileType,
  hasFile,
  isGenerating,
  documentDescription,
  error,
  onGenerate,
  onAnonymize,
  isProcessing,
}: {
  fileType: string
  hasFile: boolean
  isGenerating: boolean
  documentDescription: string
  error: string
  onGenerate: () => void
  onAnonymize: () => void
  isProcessing: boolean
}) {
  return (
    <div className="rounded-md border border-border bg-muted p-4">
      <div className="mb-3 flex items-center justify-between">
        <h4 className="text-sm font-medium">Document Analysis</h4>
        {fileType && (
          <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-1 text-xs font-medium text-primary">
            {fileType.toUpperCase()}
          </span>
        )}
      </div>

      {!documentDescription && !isGenerating && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Generate a comprehensive description to improve anonymization quality.
          </p>
          <Button onClick={onGenerate} disabled={!hasFile} className="w-full">
            {!hasFile ? "Upload a file first" : "Generate Description"}
          </Button>
        </div>
      )}

      {isGenerating && (
        <div className="flex items-center gap-2 text-blue-600">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span className="text-sm">Analyzing document with AI...</span>
        </div>
      )}

      {error && (
        <div className="mt-3 rounded border border-red-200 bg-red-50 p-2 text-xs text-red-700">
          <strong>Error:</strong> {error}
        </div>
      )}

      {documentDescription && !isGenerating && (
        <div className="space-y-3">
          <p className="text-xs text-green-700 rounded bg-green-50 p-2">
            <strong>✅ Description ready:</strong> Analysis will be used for enhanced anonymization.
          </p>
          <p className="text-xs text-muted-foreground">
            <strong>Preview:</strong> {documentDescription.substring(0, 150)}...
          </p>
          <div className="flex gap-2">
            <Button variant="outline" className="w-full bg-transparent" onClick={onAnonymize} disabled={isProcessing}>
              {isProcessing ? "Anonymizing..." : "Anonymize Content"}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
