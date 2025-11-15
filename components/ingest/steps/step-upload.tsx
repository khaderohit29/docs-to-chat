"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { FileUploader } from "@/components/ui/file-uploader"
import { Loader2 } from "lucide-react"

export function StepUpload({
  selectedFile,
  isUploading,
  progress,
  fileType,
  processingMethod,
  onFileSelected,
  onNext,
  onSkip,
}: {
  selectedFile: File | null
  isUploading: boolean
  progress: number
  fileType: string
  processingMethod: string
  onFileSelected: (file: File | null) => void
  onNext: () => void
  onSkip: () => void
}) {
  const handleFilesChange = (files: File[]) => {
    if (files.length > 0) {
      onFileSelected(files[0])
    } else {
      // Clear the file when removed
      onFileSelected(null)
    }
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl font-semibold">Step 1: Upload File</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-6">
        <div className="grid gap-3">
          <FileUploader
            files={selectedFile ? [selectedFile] : []}
            onChange={handleFilesChange}
            maxFiles={1}
            maxSize={250}
            accept=".pdf,.pptx,.docx,.xlsx,.txt"
            disabled={isUploading}
          />
          <p className="text-xs text-muted-foreground text-center">
            Supported formats: PDF, PPTX, DOCX, XLSX, TXT • Max size: 250MB
          </p>
        </div>

        {selectedFile && fileType && processingMethod && !isUploading && (
          <div className="rounded-lg border border-border bg-accent/30 p-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-muted-foreground">File type:</span>
                  <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                    {fileType.toUpperCase()}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-muted-foreground">Processing:</span>
                <span className="text-sm font-medium">
                  {processingMethod === "image_based" ? "Image-based (Vision)" : "Text extraction"}
                </span>
              </div>
            </div>
          </div>
        )}

        {isUploading && (
          <div className="space-y-3 rounded-lg border border-primary/20 bg-primary/5 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                <span className="text-sm font-medium">Processing file...</span>
              </div>
              <span className="text-sm font-medium text-primary">{progress}%</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>
        )}

        <div className="flex gap-3">
          <Button onClick={onNext} disabled={!selectedFile || isUploading} className="flex-1">
            {isUploading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processing...
              </>
            ) : (
              "Next"
            )}
          </Button>
          <Button variant="outline" onClick={onSkip} disabled={isUploading}>
            Skip
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
