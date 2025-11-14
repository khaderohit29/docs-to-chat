"use client"

import React, { Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { IngestSidebar } from "@/components/ingest/sidebar"
import { StepUpload } from "@/components/ingest/steps/step-upload"
import { StepMetadata } from "@/components/ingest/steps/step-metadata"
import { StepJargons } from "@/components/ingest/steps/step-jargons"
import { StepAnonymized } from "@/components/ingest/steps/step-anonymized"
import { DescriptionStatus } from "@/components/ingest/description-status"
import { ActivityLog } from "@/components/ingest/activity-log"
import {
  useGenerateDescription,
  useAnonymize,
  useExtractMetadata,
  useSubmitDocument,
} from "@/lib/hooks"
import type { Jargon, IngestForm } from "@/components/ingest/types"
import AuthButton from "@/components/auth/auth-button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { CheckCircle2, FileText, MessageCircle, Upload } from "lucide-react"

function IngestPageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const step = Number(searchParams.get("step") || 1)

  // Shared state across steps
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null)
  const [isUploading, setIsUploading] = React.useState(false)
  const [uploadProgress, setUploadProgress] = React.useState(0)
  const [fileType, setFileType] = React.useState<string>("")
  const [processingMethod, setProcessingMethod] = React.useState<string>("")

  const [form, setForm] = React.useState<IngestForm>({
    anonymized_title: "",
    year_of_study: "",
    study_region: "",
    company_name: "",
    status: "uploaded",
    client_categories: [],
    study_types: [],
    research_methodologies: [],
    consumer_segments: [],
    miscellaneous_tags: [],
  })

  const [jargons, setJargons] = React.useState<Jargon[]>([{ id: "default-1", jargon: "", replacement: "" }])

  const [documentDescription, setDocumentDescription] = React.useState("")
  const [isGeneratingDescription, setIsGeneratingDescription] = React.useState(false)
  const [descriptionError, setDescriptionError] = React.useState("")

  const [anonymizedText, setAnonymizedText] = React.useState("")
  const [isProcessing, setIsProcessing] = React.useState(false)

  const [activity, setActivity] = React.useState<
    Array<{ id: string; kind: "info" | "success" | "error"; message: string; createdAt: number }>
  >([])

  const [showSuccessDialog, setShowSuccessDialog] = React.useState(false)
  const [submittedDocumentId, setSubmittedDocumentId] = React.useState<string | null>(null)

  const pushActivity = React.useCallback((kind: "info" | "success" | "error", message: string) => {
    const now = Date.now()
    setActivity((prev) => [{ id: now.toString(), kind, message, createdAt: now }, ...prev].slice(0, 50))
  }, [])

  const genDesc = useGenerateDescription()
  const anonymize = useAnonymize()
  const extract = useExtractMetadata()
  const submit = useSubmitDocument()

  const goToStep = (next: number) => router.push(`?step=${next}`)

  const resetAllState = React.useCallback(() => {
    setSelectedFile(null)
    setIsUploading(false)
    setUploadProgress(0)
    setFileType("")
    setProcessingMethod("")
    setForm({
      anonymized_title: "",
      year_of_study: "",
      study_region: "",
      company_name: "",
      status: "uploaded",
      client_categories: [],
      study_types: [],
      research_methodologies: [],
      consumer_segments: [],
      miscellaneous_tags: [],
    })
    setJargons([{ id: "default-1", jargon: "", replacement: "" }])
    setDocumentDescription("")
    setIsGeneratingDescription(false)
    setDescriptionError("")
    setAnonymizedText("")
    setIsProcessing(false)
    setActivity([])
    setSubmittedDocumentId(null)
    router.push("?step=1")
  }, [router])

  const detectFileType = (file: File) => {
    const ext = file.name.toLowerCase().split(".").pop() || ""
    const imageBased = ["pdf", "pptx"]
    const textBased = ["docx", "xlsx", "txt"]
    setFileType(ext)
    if (imageBased.includes(ext)) setProcessingMethod("image_based")
    else if (textBased.includes(ext)) setProcessingMethod("text_based")
    else setProcessingMethod("unknown")
  }

  const handleFileChange = async (file: File | null) => {
    if (!file) {
      setSelectedFile(null)
      setFileType("")
      setProcessingMethod("")
      setUploadProgress(0)
      pushActivity("info", "File removed")
      return
    }

    setSelectedFile(file)
    detectFileType(file)

    try {
      setIsUploading(true)
      setUploadProgress(0)

      // Simulated progress UI
      const prog = setInterval(() => {
        setUploadProgress((p) => {
          if (p >= 90) {
            clearInterval(prog)
            return p
          }
          return p + 10
        })
      }, 200)

      const data = await extract.mutateAsync({ file })
      const meta = data?.metadata || {}

      if (data.file_type) setFileType(data.file_type)
      if (data.processing_method) setProcessingMethod(data.processing_method)

      setForm((f) => ({
        ...f,
        anonymized_title: meta.title || f.anonymized_title,
        study_region: meta.region || f.study_region,
        year_of_study: meta.year || f.year_of_study,
        company_name: meta.company_name || f.company_name,
        client_categories: meta.company_category ? [meta.company_category] : f.client_categories,
        research_methodologies: meta.research_methodologies || f.research_methodologies,
        study_types: meta.study_types || f.study_types,
        consumer_segments: meta.consumer_segments || f.consumer_segments,
        miscellaneous_tags: meta.miscellaneous_tags || f.miscellaneous_tags,
      }))

      setUploadProgress(100)
      setTimeout(() => goToStep(2), 400)
    } catch (e) {
      pushActivity("error", "Upload failed")
    } finally {
      setIsUploading(false)
    }
  }

  const onGenerateDescription = async () => {
    if (!selectedFile) {
      pushActivity("error", "Please upload a file first")
      setDescriptionError("Please upload a file first")
      return
    }
    setIsGeneratingDescription(true)
    setDescriptionError("")
    try {
      pushActivity("info", "Generating document description...")
      const result = await genDesc.mutateAsync({ file: selectedFile })
      setDocumentDescription(result.description || "")
      pushActivity("success", "Description generated successfully")
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setDescriptionError(msg)
      pushActivity("error", `Description generation failed: ${msg}`)
    } finally {
      setIsGeneratingDescription(false)
    }
  }

  const onAnonymize = async () => {
    if (!documentDescription.trim()) {
      setDescriptionError("Generate document description first")
      pushActivity("error", "Generate document description first")
      return
    }
    setIsProcessing(true) // retains local button disables; anonymize.isPending also reflects this
    try {
      const validJargons = jargons.filter((j) => j.jargon.trim() && j.replacement.trim())
      const res = await anonymize.mutateAsync({
        content: documentDescription,
        client_category: form.client_categories[0] || "Company",
        company_name: form.company_name || undefined,
        jargons: validJargons,
        document_description: documentDescription.slice(0, 500),
      })
      if (res.success) {
        setAnonymizedText(res.anonymized_content)
        pushActivity("success", "Content anonymized successfully")
      } else {
        pushActivity("error", `Anonymization failed: ${res.errors?.join(", ")}`)
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      pushActivity("error", `Anonymization failed: ${msg}`)
    } finally {
      setIsProcessing(false)
    }
  }

  const onSubmit = async () => {
    setIsProcessing(true) // retains local button disables; submit.isPending also reflects this
    try {
      pushActivity("info", "Submitting document to database...")
      const validJargons = jargons.filter((j) => j.jargon.trim() && j.replacement.trim())
      const res = await submit.mutateAsync({
        file_name: selectedFile?.name || "file.pdf",
        file_type: fileType,
        file_size: selectedFile?.size || 0,
        processing_method: processingMethod,
        anonymized_title: form.anonymized_title,
        year_of_study: form.year_of_study,
        study_region: form.study_region,
        company_name: form.company_name || undefined,
        client_categories: form.client_categories,
        study_types: form.study_types,
        research_methodologies: form.research_methodologies,
        consumer_segments: form.consumer_segments,
        miscellaneous_tags: form.miscellaneous_tags,
        anonymized_text: anonymizedText,
        document_description: documentDescription,
        jargons: validJargons.map((j) => ({ jargon: j.jargon, replacement: j.replacement })),
      })
      if (res.success) {
        pushActivity("success", `Document submitted successfully! ID: ${res.document_id}`)
        setSubmittedDocumentId(res.document_id || null)
        setShowSuccessDialog(true)
      } else {
        pushActivity("error", `Submission failed: ${res.errors?.join(", ")}`)
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      pushActivity("error", `Submission failed: ${msg}`)
    } finally {
      setIsProcessing(false)
    }
  }

  const steps = [
    { number: 1, label: "Upload" },
    { number: 2, label: "Metadata" },
    { number: 3, label: "Jargons" },
    { number: 4, label: "Text" },
  ]

  return (
    <main className="min-h-screen bg-background">
      {/* Theme Toggle */}
      <div className="fixed top-4 right-4 z-50">
        <AuthButton />
      </div>

      <div className="mx-auto max-w-7xl p-6">
        <Card className="grid grid-cols-1 md:grid-cols-[260px_1fr] overflow-hidden py-0">
          <IngestSidebar
            steps={steps}
            currentStep={step}
            onNavigate={goToStep}
            statuses={{
              file: !!selectedFile,
              description: !!documentDescription,
              anonymized: !!anonymizedText,
              isUploading,
              isGenerating: isGeneratingDescription || genDesc.isPending,
              isProcessing: isProcessing || anonymize.isPending || submit.isPending,
            }}
          />
          <div className="p-4 md:p-6">
            {/* <div className="mb-6">
              <ProgressIndicator step={step} total={steps.length} />
            </div> */}

            {/* Status + Description helper for steps 2-4 */}
            {step > 1 && (
              <div className="mb-4">
                <DescriptionStatus
                  fileType={fileType}
                  hasFile={!!selectedFile}
                  isGenerating={isGeneratingDescription || genDesc.isPending}
                  documentDescription={documentDescription}
                  error={descriptionError || (genDesc.error ? (genDesc.error as Error).message : "")}
                  onGenerate={onGenerateDescription}
                  onAnonymize={onAnonymize}
                  isProcessing={isProcessing || anonymize.isPending}
                />
              </div>
            )}

            <div className={cn("space-y-6")}>
              {step === 1 && (
                <StepUpload
                  selectedFile={selectedFile}
                  isUploading={isUploading}
                  progress={uploadProgress}
                  fileType={fileType}
                  processingMethod={processingMethod}
                  onFileSelected={handleFileChange}
                  onNext={() => goToStep(2)}
                  onSkip={() => goToStep(2)}
                />
              )}

              {step === 2 && (
                <StepMetadata 
                  form={form} 
                  setForm={setForm} 
                  onBack={() => goToStep(1)} 
                  onNext={async () => {
                    if (!documentDescription && selectedFile) {
                      await onGenerateDescription()
                    }
                    goToStep(3)
                  }}
                  isGenerating={isGeneratingDescription || genDesc.isPending}
                />
              )}

              {step === 3 && (
                <StepJargons
                  jargons={jargons}
                  setJargons={setJargons}
                  onBack={() => goToStep(2)}
                  onNext={async () => {
                    await onAnonymize()
                    goToStep(4)
                  }}
                  isProcessing={isProcessing || anonymize.isPending}
                />
              )}

              {step === 4 && (
                <StepAnonymized
                  anonymizedText={anonymizedText}
                  setAnonymizedText={setAnonymizedText}
                  form={form}
                  jargons={jargons}
                  hasDescription={!!documentDescription}
                  isProcessing={isProcessing || submit.isPending}
                  onAnonymize={onAnonymize}
                  onBack={() => goToStep(3)}
                  onSubmit={onSubmit}
                />
              )}
            </div>

            <ActivityLog entries={activity} />
          </div>
        </Card>
      </div>

      {/* Success Dialog */}
      <Dialog open={showSuccessDialog} onOpenChange={(open) => {
        if (!open) {
          setShowSuccessDialog(false)
          resetAllState()
        }
      }}>
        <DialogContent className="min-w-4xl" showCloseButton={false}>
          <div className="flex flex-col items-center text-center py-2">
            <div className="flex items-center justify-center w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/20 mb-4">
              <CheckCircle2 className="w-8 h-8 text-green-600 dark:text-green-400" />
            </div>
            <div className="space-y-2 w-full">
              <DialogHeader className="text-center sm:text-center items-center">
                <DialogTitle className="text-xl font-semibold">Document Submitted Successfully!</DialogTitle>
                <DialogDescription className="text-sm">
                  Your document has been successfully submitted to the database.
                </DialogDescription>
                {submittedDocumentId && (
                  <div className="mt-3 px-3 py-2 rounded-md bg-muted text-sm font-mono break-all">
                    Document ID: {submittedDocumentId}
                  </div>
                )}
              </DialogHeader>
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2 sm:justify-center sm:gap-3 mt-6">
            <Button
              variant="outline"
              onClick={() => {
                setShowSuccessDialog(false)
                resetAllState()
              }}
              className="w-full sm:w-auto"
            >
              <Upload className="w-4 h-4 mr-2" />
              Start New Upload
            </Button>
            <Button
              onClick={() => {
                setShowSuccessDialog(false)
                router.push("/document-management")
              }}
              className="w-full sm:w-auto"
            >
              <FileText className="w-4 h-4 mr-2" />
              View Documents
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setShowSuccessDialog(false)
                router.push("/chat")
              }}
              className="w-full sm:w-auto"
            >
              <MessageCircle className="w-4 h-4 mr-2" />
              Chat with AI
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  )
}

export default function IngestPage() {
  return (
    <Suspense fallback={
      <main className="min-h-screen bg-background">
        <div className="fixed top-4 right-4 z-50">
          <AuthButton />
        </div>
        <div className="mx-auto max-w-7xl p-6">
          <Card className="grid grid-cols-1 md:grid-cols-[260px_1fr] overflow-hidden py-0">
            {/* Sidebar skeleton */}
            <div className="border-r border-border p-4 space-y-4">
              <div className="h-8 bg-muted rounded animate-pulse" />
              <div className="space-y-2">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-12 bg-muted rounded animate-pulse" style={{ animationDelay: `${i * 100}ms` }} />
                ))}
              </div>
            </div>
            {/* Content skeleton */}
            <div className="p-4 md:p-6 space-y-6">
              <div className="space-y-4">
                <div className="h-8 bg-muted rounded w-1/3 animate-pulse" />
                <div className="h-32 bg-muted rounded animate-pulse" />
                <div className="h-64 bg-muted rounded animate-pulse" />
              </div>
            </div>
          </Card>
        </div>
      </main>
    }>
      <IngestPageContent />
    </Suspense>
  )
}