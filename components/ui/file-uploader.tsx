"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Upload, X, FileText } from "lucide-react"
import { Button } from "@/components/ui/button"

interface FileUploaderProps {
  files: File[]
  onChange: (files: File[]) => void
  maxFiles?: number
  maxSize?: number // in MB
  accept?: string
  disabled?: boolean
  className?: string
}

export function FileUploader({
  files,
  onChange,
  maxFiles = 1,
  maxSize = 10,
  accept = ".pdf,.pptx,.docx,.xlsx,.txt",
  disabled = false,
  className,
}: FileUploaderProps) {
  const [isDragging, setIsDragging] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement>(null)

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    if (!disabled) {
      setIsDragging(true)
    }
  }

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)

    if (disabled) return

    const droppedFiles = Array.from(e.dataTransfer.files)
    handleFiles(droppedFiles)
  }

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selectedFiles = Array.from(e.target.files)
      handleFiles(selectedFiles)
    }
  }

  const handleFiles = (newFiles: File[]) => {
    // Filter files based on size
    const validFiles = newFiles.filter((file) => {
      const sizeInMB = file.size / (1024 * 1024)
      return sizeInMB <= maxSize
    })

    // Limit number of files
    const filesToAdd = validFiles.slice(0, maxFiles - files.length)

    if (filesToAdd.length > 0) {
      onChange([...files, ...filesToAdd])
    }
  }

  const removeFile = (index: number) => {
    const newFiles = files.filter((_, i) => i !== index)
    onChange(newFiles)
  }

  const handleClick = () => {
    inputRef.current?.click()
  }

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes"
    const k = 1024
    const sizes = ["Bytes", "KB", "MB", "GB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + " " + sizes[i]
  }

  const getFileExtension = (filename: string) => {
    return filename.split('.').pop()?.toUpperCase() || 'FILE'
  }

  return (
    <div className={cn("w-full", className)}>
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleClick}
        className={cn(
          "relative cursor-pointer rounded-lg border-2 border-dashed transition-all duration-200",
          isDragging
            ? "border-primary bg-primary/5 scale-[1.01]"
            : "border-border hover:border-primary/50 hover:bg-accent/50",
          disabled && "cursor-not-allowed opacity-50",
          files.length === 0 ? "p-12" : "p-6"
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          onChange={handleFileInput}
          disabled={disabled}
          multiple={maxFiles > 1}
          className="hidden"
        />

        {files.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 text-center">
            <div className={cn(
              "rounded-full bg-primary/10 p-4 transition-transform duration-200",
              isDragging && "scale-110"
            )}>
              <Upload className={cn(
                "h-8 w-8 text-primary transition-all duration-200",
                isDragging && "animate-bounce"
              )} />
            </div>
            <div className="space-y-2">
              <p className="text-base font-medium">
                {isDragging ? "Drop your file here" : "Drag & drop your file here"}
              </p>
              <p className="text-sm text-muted-foreground">
                or click to browse
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              Max file size: {maxSize}MB • Max files: {maxFiles}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {files.map((file, index) => (
              <div
                key={index}
                className="group relative flex items-center gap-3 rounded-md border border-border bg-background p-3 transition-all hover:bg-accent"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10">
                  <FileText className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{file.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatFileSize(file.size)} • {getFileExtension(file.name)}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={(e) => {
                    e.stopPropagation()
                    removeFile(index)
                  }}
                  disabled={disabled}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
            {files.length < maxFiles && (
              <Button
                variant="outline"
                className="w-full"
                onClick={handleClick}
                disabled={disabled}
              >
                <Upload className="mr-2 h-4 w-4" />
                Add {files.length > 0 ? "Another" : ""} File
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

