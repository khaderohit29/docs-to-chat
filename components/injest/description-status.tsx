"use client"

import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import ReactMarkdown from "react-markdown"
import { useState } from "react"
import { Eye, EyeOff } from "lucide-react"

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
        <div className="flex items-center gap-2 text-primary">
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
        <DescriptionDisplay
          description={documentDescription}
          onAnonymize={onAnonymize}
          isProcessing={isProcessing}
        />
      )}
    </div>
  )
}

function DescriptionDisplay({
  description,
  onAnonymize,
  isProcessing,
}: {
  description: string
  onAnonymize: () => void
  isProcessing: boolean
}) {
  const [isExpanded, setIsExpanded] = useState(true)

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-green-700 rounded bg-green-50 px-2 py-1 inline-block">
          Description ready
        </p>
        <Button
          variant="outline"
          size="default"
          onClick={() => setIsExpanded(!isExpanded)}
          className="h-6 px-2 text-xs cursor-pointer"
        >
          {isExpanded ? <div className="flex items-center gap-2"><EyeOff size={16} className="h-4 w-4" /> Hide</div> : <div className="flex items-center gap-2"><Eye size={16} className="h-4 w-4" /> Show</div>}
        </Button>
      </div>

      {isExpanded && (
        <ScrollArea className="h-[300px] rounded-md border border-border bg-background p-4">
          <div className="prose prose-sm max-w-none dark:prose-invert text-sm">
            <ReactMarkdown>{description}</ReactMarkdown>
          </div>
        </ScrollArea>
      )}

    </div>
  )
}
