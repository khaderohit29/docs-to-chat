"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"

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
  onFileSelected: (file: File) => void
  onNext: () => void
  onSkip: () => void
}) {
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl font-semibold">Step 1: Upload File</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-6">
        <div className="grid gap-2">
          <Label htmlFor="file">Select File (PDF, PPTX, DOCX, XLSX, TXT)</Label>
          <div className="relative">
            <Input
              id="file"
              type="file"
              accept=".pdf,.pptx,.docx,.xlsx,.txt"
              onChange={(e) => {
                if (e.target.files?.[0]) onFileSelected(e.target.files[0])
              }}
              disabled={isUploading}
              className="cursor-pointer"
            />
            {isUploading && (
              <div className="absolute inset-0 flex items-center justify-center bg-background/80">
                <div className="flex items-center gap-2">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                  <span className="text-sm text-muted-foreground">Uploading...</span>
                </div>
              </div>
            )}
          </div>
          <p className="text-xs text-muted-foreground">Supported formats: PDF, PPTX, DOCX, XLSX, TXT</p>
        </div>

        {selectedFile && (
          <div className="rounded-md border border-border bg-muted p-4">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <p className="text-sm font-medium">Selected file:</p>
                <p className="text-sm text-muted-foreground">{selectedFile.name}</p>
              </div>
              {fileType && (
                <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-1 text-xs font-medium text-primary">
                  {fileType.toUpperCase()}
                </span>
              )}
            </div>
            {processingMethod && (
              <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                <span>Processing method:</span>
                <span className="font-medium">
                  {processingMethod === "image_based" ? "Image-based (Vision)" : "Text extraction"}
                </span>
              </div>
            )}
          </div>
        )}

        {isUploading && (
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Uploading...</span>
              <span>{progress}%</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>
        )}

        <div className="flex gap-3">
          <Button onClick={onNext} disabled={!selectedFile || isUploading} className="flex-1">
            {isUploading ? "Processing..." : "Next"}
          </Button>
          <Button variant="outline" onClick={onSkip} disabled={isUploading}>
            Skip
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
