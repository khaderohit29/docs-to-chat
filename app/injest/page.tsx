"use client"

import React from "react"
import { useAnonymize, useGenerateDescription, useExtractMetadata } from "./hooks"
import { useSearchParams, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"



const Injest = () => {
  const router = useRouter()
  const searchParams = useSearchParams()
  const step = Number(searchParams.get("step") || 1)
  const id = searchParams.get("id") || ""

  // Step 1: File upload
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null)
  const [isUploading, setIsUploading] = React.useState(false)
  const [uploadProgress, setUploadProgress] = React.useState(0)
  const [fileType, setFileType] = React.useState<string>("")
  const [processingMethod, setProcessingMethod] = React.useState<string>("")
  const [useGemini, setUseGemini] = React.useState<boolean>(true)
  
  // Step 2: Metadata fields
  const [form, setForm] = React.useState({
    anonymized_title: "",
    year_of_study: "",
    countries_markets: [] as string[],
    status: "uploaded",
    research_methodologies: [] as string[],
    study_type: "",
    document_type: "",
    client_category: "",
    client_anonymized_name: "",
    miscellaneous_tags: [] as string[],
    team_access_region: "",
    consumer_segments: [] as string[],
  })
  
  // Step 3: Anonymized text
  const [anonymizedText, setAnonymizedText] = React.useState("")
  
  // Step 4: Company jargons
  const [jargons, setJargons] = React.useState<Array<{id: string, jargon: string, replacement: string}>>([
    { id: 'default-1', jargon: '', replacement: '' }
  ])
  const [isProcessing, setIsProcessing] = React.useState(false)
  
  // Document description tracking
  const [documentDescription, setDocumentDescription] = React.useState<string>("")
  const [isGeneratingDescription, setIsGeneratingDescription] = React.useState(false)
  const [descriptionError, setDescriptionError] = React.useState<string>("")


  // Activity log entries
  const [activity, setActivity] = React.useState<Array<{ id: string, kind: 'info'|'success'|'error', message: string, createdAt: number }>>([])
  const pushActivity = (kind: 'info'|'success'|'error', message: string) => {
    const now = Date.now()
    setActivity(prev => [{ id: now.toString(), kind, message, createdAt: now }, ...prev].slice(0, 50))
  }

  // TanStack Query hooks
  const generateDescriptionMutation = useGenerateDescription()
  const anonymizeMutation = useAnonymize()
  const extractMetadataMutation = useExtractMetadata()

  // Generate description function
  const generateDescription = async () => {
    if (!selectedFile) {
      alert("Please upload a file first")
      return
    }

    setIsGeneratingDescription(true)
    setDescriptionError("")
    
    try {
      pushActivity('info', `Generating document description... (${useGemini ? 'with Gemini AI' : 'text extraction'})`)
      const result = await generateDescriptionMutation.mutateAsync({ 
        file: selectedFile,
        useGemini: useGemini 
      })
      pushActivity('success', 'Description generated successfully')
      
      setDocumentDescription(result.description)
      setDescriptionError("")
      
    } catch (error) {
      console.error("❌ Description generation failed:", error)
      pushActivity('error', `Description generation failed: ${error instanceof Error ? error.message : String(error)}`)
      setDescriptionError(error instanceof Error ? error.message : String(error))
    } finally {
      setIsGeneratingDescription(false)
    }
  }

  // Unified anonymization
  const runAnonymization = async () => {
    if (!documentDescription.trim()) {
      alert("Please generate document description first")
      return
    }

    setIsProcessing(true)
    try {
      const validJargons = jargons.filter(j => j.jargon.trim() && j.replacement.trim())
      const result = await anonymizeMutation.mutateAsync({
        content: documentDescription,
        client_category: form.client_category || "Company",
        jargons: validJargons,
        document_description: documentDescription.substring(0, 500)
      })
      if (result.success) {
        setAnonymizedText(result.anonymized_content)
        pushActivity('success', 'Content anonymized successfully')
      } else {
        console.error("❌ Anonymization failed:", result.errors)
        pushActivity('error', `Anonymization failed: ${result.errors?.join(', ')}`)
        alert(`Anonymization failed: ${result.errors.join(", ")}`)
      }
    } catch (error) {
      console.error("❌ Error anonymizing content:", error)
      const errorMessage = error instanceof Error ? error.message : String(error)
      pushActivity('error', `Anonymization failed: ${errorMessage}`)
      alert(`Anonymization failed: ${errorMessage}`)
    } finally {
      setIsProcessing(false)
    }
  }
 
  const clientCategoryOptions = [
    "FMCG",
    "Automotive",
    "Hospitality",
    "NGO",
    "Technology",
    "Finance",
    "Healthcare",
    "Retail",
    "Energy",
    "Telecom",
  ]
  const consumerSegmentOptions = ["Senior", "Gen Z", "HB (high-builder)"]
  const methodologyOptions = ["semiotic analysis", "IDIs", "quantitative survey"]
  const studyTypeOptions = ["Innovation study", "Consumer research study", "Strategic report"]
  const miscTagOptions = ["award-winning", "exploratory study", "new methodology"]

  // Jargon management functions
  const addJargon = () => {
    const newJargon = {
      id: Date.now().toString(),
      jargon: "",
      replacement: ""
    }
    setJargons([...jargons, newJargon])
  }

  const removeJargon = (id: string) => {
    setJargons(jargons.filter(j => j.id !== id))
  }

  const updateJargon = (id: string, field: 'jargon' | 'replacement', value: string) => {
    setJargons(jargons.map(j => 
      j.id === id ? { ...j, [field]: value } : j
    ))
  }

  // Auto-detect file type and set useGemini accordingly
  const detectFileTypeAndSetGemini = (file: File) => {
    const ext = file.name.toLowerCase().split('.').pop() || ''
    const imageBasedTypes = ['pdf', 'pptx']
    const textBasedTypes = ['docx', 'xlsx', 'txt']
    
    setFileType(ext)
    
    // Auto-set useGemini based on file type
    if (imageBasedTypes.includes(ext)) {
      setUseGemini(true)  // Image-based always uses Gemini
      setProcessingMethod('image_based')
    } else if (textBasedTypes.includes(ext)) {
      setUseGemini(false)  // Text-based uses docling by default, but can be toggled
      setProcessingMethod('text_based')
    } else {
      setUseGemini(true)
      setProcessingMethod('unknown')
    }
  }

  // Handlers
  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    console.log("File changed")
    if (!(event.target.files && event.target.files[0])) return

    const file = event.target.files[0]
    setSelectedFile(file)
    
    // Detect file type and auto-set Gemini usage
    detectFileTypeAndSetGemini(file)

    // Upload to backend and prefill metadata
    try {
      setIsUploading(true)
      setUploadProgress(0)
      
      // Simulate progress
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => {
          if (prev >= 90) {
            clearInterval(progressInterval)
            return prev
          }
          return prev + 10
        })
      }, 200)

      const data = await extractMetadataMutation.mutateAsync({ 
        file: file,
        useGemini: useGemini 
      })
      const meta = data?.metadata || {}
      
      // Update file type info from server response
      if (data.file_type) setFileType(data.file_type)
      if (data.processing_method) setProcessingMethod(data.processing_method)
      
      setForm((f) => ({
        ...f,
        anonymized_title: meta.title || f.anonymized_title,
        team_access_region: meta.region || f.team_access_region,
        year_of_study: meta.year || f.year_of_study,
        client_anonymized_name: meta.company_name || f.client_anonymized_name,
        client_category: meta.company_category || f.client_category,
      }))
      
      // No background job anymore
      
      setUploadProgress(100)
      setTimeout(() => {
        router.push(`?step=${2}${id ? `&id=${id}` : ""}`)
      }, 500)
    } catch (e) {
      console.error("Upload failed", e)
    } finally {
      setIsUploading(false)
    }
  }

  const handleNext = () => {
    router.push(`?step=${step + 1}${id ? `&id=${id}` : ""}`)
  }
  
  const handlePrev = () => {
    router.push(`?step=${step - 1}${id ? `&id=${id}` : ""}`)
  }

  const handleSkip = () => {
    router.push(`?step=${step + 1}${id ? `&id=${id}` : ""}`)
  }

  // Clean progress indicator component
  const ProgressIndicator = () => {
    const steps = [
      { number: 1, label: 'Upload' },
      { number: 2, label: 'Metadata' },
      { number: 3, label: 'Jargons' },
      { number: 4, label: 'Text' }
    ]

    return (
      <div className="mb-10">
        <div className="relative">
          {/* Background line */}
          <div className="absolute top-4 left-4 right-4 h-px bg-border" />
          
          {/* Progress line */}
          <div 
            className="absolute top-4 left-4 h-px bg-primary transition-all duration-300 ease-out"
            style={{ 
              width: `calc(${((step - 1) / 3) * 100}% - ${((step - 1) / 3) * 32}px)` 
            }}
          />
          
          {/* Steps */}
          <div className="relative flex justify-between">
            {steps.map((stepItem, index) => {
              const isCompleted = stepItem.number < step
              const isCurrent = stepItem.number === step
              
              return (
                <div key={stepItem.number} className="flex flex-col items-center">
                  <div className={`
                    relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium
                    transition-all duration-200 ease-out
                    ${isCompleted 
                      ? 'bg-primary text-primary-foreground shadow-sm' 
                      : isCurrent
                      ? 'bg-primary text-primary-foreground shadow-sm ring-4 ring-primary/20'
                      : 'bg-background text-muted-foreground border-2 border-border'
                    }
                  `}>
                    {stepItem.number}
                  </div>
                  <span className={`
                    mt-3 text-xs font-medium transition-colors duration-200
                    ${isCurrent 
                      ? 'text-foreground' 
                      : isCompleted
                      ? 'text-muted-foreground'
                      : 'text-muted-foreground/70'
                    }
                  `}>
                    {stepItem.label}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
        
        {/* Step counter */}
        <div className="mt-6 text-center">
          <span className="text-sm text-muted-foreground">
            Step {step} of {steps.length}
          </span>
        </div>
      </div>
    )
  }

  // Step 1 UI
  if (step === 1) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <Card className="w-full max-w-2xl shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl font-semibold">Step 1: Upload File</CardTitle>
          </CardHeader>
          <CardContent>
            <ProgressIndicator />
            <div className="grid gap-6">
              <div className="grid gap-2">
                <Label htmlFor="file" className="text-sm font-medium">
                  Select File (PDF, PPTX, DOCX, XLSX, TXT)
                </Label>
                <div className="relative">
                  <Input 
                    id="file" 
                    type="file" 
                    accept=".pdf,.pptx,.docx,.xlsx,.txt"
                    onChange={handleFileChange}
                    disabled={isUploading}
                    className="cursor-pointer"
                  />
                  {isUploading && (
                    <div className="absolute inset-0 flex items-center justify-center bg-white/80 dark:bg-gray-800/80">
                      <div className="flex items-center gap-2">
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent"></div>
                        <span className="text-sm text-muted-foreground">Uploading...</span>
                      </div>
                    </div>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  Supported formats: PDF, PowerPoint, Word, Excel, Text files
                </p>
              </div>

              {selectedFile && (
                <div className="space-y-3">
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
                          {processingMethod === 'image_based' ? '📸 Image-based (Gemini Vision)' : '📄 Text extraction (Docling)'}
                        </span>
                      </div>
                    )}
                  </div>
                  
                  {/* Gemini Toggle */}
                  {processingMethod === 'text_based' && (
                    <div className="rounded-md border border-border bg-card p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <Label htmlFor="use-gemini" className="text-sm font-medium cursor-pointer">
                            Use Gemini AI Enhancement
                          </Label>
                          <p className="text-xs text-muted-foreground mt-1">
                            Enable AI-powered analysis for better metadata extraction
                          </p>
                        </div>
                        <input
                          id="use-gemini"
                          type="checkbox"
                          checked={useGemini}
                          onChange={(e) => setUseGemini(e.target.checked)}
                          className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-2 focus:ring-primary"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {isUploading && (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Uploading...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <Progress value={uploadProgress} className="h-2" />
                </div>
              )}

              <div className="flex gap-3">
                <Button 
                  onClick={handleNext} 
                  disabled={!selectedFile || isUploading}
                  className="flex-1"
                >
                  {isUploading ? "Processing..." : "Next"}
                </Button>
                <Button 
                  variant="outline" 
                  onClick={handleSkip}
                  disabled={isUploading}
                >
                  Skip
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Description Status Component
  const DescriptionStatusDisplay = () => {
    return (
      <div className="rounded-md border border-border bg-muted p-4 mb-6">
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-sm font-medium">Document Analysis</h4>
          {fileType && (
            <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-1 text-xs font-medium text-primary">
              {fileType.toUpperCase()}
            </span>
          )}
        </div>
        
        {/* Gemini Toggle for text-based files */}
        {processingMethod === 'text_based' && !documentDescription && (
          <div className="mb-3 rounded-md border border-border bg-card p-3">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <Label htmlFor="use-gemini-analysis" className="text-xs font-medium cursor-pointer">
                  Use Gemini AI
                </Label>
                <p className="text-xs text-muted-foreground mt-0.5">
                  AI-powered analysis
                </p>
              </div>
              <input
                id="use-gemini-analysis"
                type="checkbox"
                checked={useGemini}
                onChange={(e) => setUseGemini(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>
        )}
        
        {!documentDescription && !isGeneratingDescription && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Generate a comprehensive description of your document to improve anonymization quality.
            </p>
            <Button 
              onClick={generateDescription}
              disabled={!selectedFile}
              className="w-full"
            >
              {!selectedFile ? "Upload a file first" : `Generate Description ${useGemini ? '(with Gemini)' : '(Text extraction)'}`}
            </Button>
          </div>
        )}
        
        {documentDescription && !isGeneratingDescription && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Document description generated successfully! Now you can anonymize the content.
            </p>
            <Button 
              onClick={runAnonymization}
              disabled={isProcessing}
              className="w-full"
            >
              {isProcessing ? "Anonymizing..." : "Anonymize Content"}
            </Button>
          </div>
        )}
        
        {isGeneratingDescription && (
          <div className="flex items-center gap-2">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent"></div>
            <span className="text-sm text-blue-600">Analyzing document pages with AI...</span>
          </div>
        )}
        
        {descriptionError && (
          <div className="mt-2 text-xs text-red-600 bg-red-50 p-2 rounded">
            <strong>Error:</strong> {descriptionError}
          </div>
        )}
        
        {documentDescription && (
          <div className="space-y-2">
            <div className="text-xs text-green-600 bg-green-50 p-2 rounded">
              <strong>✅ Description ready:</strong> Document analysis complete and will be used for enhanced anonymization.
            </div>
            <div className="text-xs text-muted-foreground">
              <strong>Preview:</strong> {documentDescription.substring(0, 150)}...
            </div>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setDocumentDescription("")}
              className="w-full"
            >
              Regenerate Description
            </Button>
          </div>
        )}
      </div>
    )
  }

  // Compact status header across steps 2-4
  const StatusHeader = () => {
    const hasFile = Boolean(selectedFile)
    const hasDescription = Boolean(documentDescription)
    return (
      <div className="mb-6 flex flex-wrap gap-2">
        <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium border ${hasFile ? 'bg-green-50 text-green-700 border-green-200' : 'bg-muted text-muted-foreground border-border'}`}>
          {hasFile ? 'File ready' : 'No file'}
        </span>
        <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium border ${isGeneratingDescription ? 'bg-blue-50 text-blue-700 border-blue-200' : hasDescription ? 'bg-green-50 text-green-700 border-green-200' : 'bg-muted text-muted-foreground border-border'}`}>
          {isGeneratingDescription ? 'Analyzing…' : hasDescription ? 'Description ready' : 'No description'}
        </span>
        <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium border ${isProcessing ? 'bg-amber-50 text-amber-700 border-amber-200' : anonymizedText ? 'bg-green-50 text-green-700 border-green-200' : 'bg-muted text-muted-foreground border-border'}`}>
          {isProcessing ? 'Anonymizing…' : anonymizedText ? 'Anonymized' : 'Not anonymized'}
        </span>
      </div>
    )
  }

  // Activity Log UI
  const ActivityLog = () => {
    if (activity.length === 0) return null
    return (
      <div className="rounded-md border border-border bg-card p-3 mb-6">
        <h4 className="text-sm font-medium mb-2">Activity</h4>
        <div className="max-h-40 overflow-auto space-y-1 text-xs">
          {activity.map(entry => {
            const color = entry.kind === 'success' ? 'text-green-700' : entry.kind === 'error' ? 'text-red-700' : 'text-muted-foreground'
            const icon = entry.kind === 'success' ? '✅' : entry.kind === 'error' ? '⚠️' : 'ℹ️'
            const time = new Date(entry.createdAt).toLocaleTimeString()
            return (
              <div key={entry.id} className={`flex items-center gap-2 ${color}`}>
                <span className="shrink-0">{icon}</span>
                <span className="flex-1">{entry.message}</span>
                <span className="text-[10px] text-muted-foreground shrink-0">{time}</span>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  // Step 2 UI
  if (step === 2) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <Card className="w-full max-w-4xl shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl font-semibold">Step 2: Enter Metadata</CardTitle>
          </CardHeader>
          <CardContent>
            <ProgressIndicator />
            <StatusHeader />
            <DescriptionStatusDisplay />
            <ActivityLog />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="grid gap-2 md:col-span-2">
                <Label htmlFor="title" className="text-sm font-medium">Title</Label>
                <Input
                  id="title"
                  placeholder="Enter document title"
                  value={form.anonymized_title || ""}
                  onChange={(e) => setForm((f) => ({ ...f, anonymized_title: e.target.value }))}
                />
              </div>
              
              <div className="grid gap-2">
                <Label htmlFor="year-of-study" className="text-sm font-medium">Year of Study</Label>
                <Input
                  id="year-of-study"
                  type="number"
                  inputMode="numeric"
                  placeholder="e.g., 2024"
                  value={form.year_of_study || ""}
                  onChange={(e) => setForm((f) => ({ ...f, year_of_study: e.target.value }))}
                />
              </div>
              
              <div className="grid gap-2">
                <Label htmlFor="region" className="text-sm font-medium">Region</Label>
                <Input
                  id="region"
                  placeholder="e.g., Thailand"
                  value={form.team_access_region || ""}
                  onChange={(e) => setForm((f) => ({ ...f, team_access_region: e.target.value }))}
                />
              </div>
              
              <div className="grid gap-2">
                <Label htmlFor="client-category" className="text-sm font-medium">Client Category</Label>
                <Select
                  value={form.client_category || ""}
                  onValueChange={(value) => setForm((f) => ({ ...f, client_category: value }))}
                >
                  <SelectTrigger id="client-category" className="w-full">
                    <SelectValue placeholder="Select Client Category" />
                  </SelectTrigger>
                  <SelectContent>
                    {clientCategoryOptions.map((opt) => (
                      <SelectItem key={opt} value={opt}>
                        {opt}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="grid gap-2">
                <Label htmlFor="study-type" className="text-sm font-medium">Study Type</Label>
                <Select
                  value={form.study_type || ""}
                  onValueChange={(value) => setForm((f) => ({ ...f, study_type: value }))}
                >
                  <SelectTrigger id="study-type" className="w-full">
                    <SelectValue placeholder="Select Study Type" />
                  </SelectTrigger>
                  <SelectContent>
                    {studyTypeOptions.map((opt) => (
                      <SelectItem key={opt} value={opt}>
                        {opt}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="grid gap-2">
                <Label htmlFor="research-methodology" className="text-sm font-medium">Research Methodology</Label>
                <Select
                  value={form.research_methodologies[0] || ""}
                  onValueChange={(value) => setForm((f) => ({ ...f, research_methodologies: [value] }))}
                >
                  <SelectTrigger id="research-methodology" className="w-full">
                    <SelectValue placeholder="Select Methodology" />
                  </SelectTrigger>
                  <SelectContent>
                    {methodologyOptions.map((opt) => (
                      <SelectItem key={opt} value={opt}>
                        {opt}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="grid gap-2">
                <Label htmlFor="consumer-segment" className="text-sm font-medium">Consumer Segment</Label>
                <Select
                  value={form.consumer_segments[0] || ""}
                  onValueChange={(value) => setForm((f) => ({ ...f, consumer_segments: [value] }))}
                >
                  <SelectTrigger id="consumer-segment" className="w-full">
                    <SelectValue placeholder="Select Consumer Segment" />
                  </SelectTrigger>
                  <SelectContent>
                    {consumerSegmentOptions.map((opt) => (
                      <SelectItem key={opt} value={opt}>
                        {opt}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="grid gap-2">
                <Label htmlFor="miscellaneous-tag" className="text-sm font-medium">Miscellaneous Tag</Label>
                <Select
                  value={form.miscellaneous_tags[0] || ""}
                  onValueChange={(value) => setForm((f) => ({ ...f, miscellaneous_tags: [value] }))}
                >
                  <SelectTrigger id="miscellaneous-tag" className="w-full">
                    <SelectValue placeholder="Select Tag" />
                  </SelectTrigger>
                  <SelectContent>
                    {miscTagOptions.map((opt) => (
                      <SelectItem key={opt} value={opt}>
                        {opt}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="grid gap-2 md:col-span-2">
                <Label className="text-sm font-medium">Detected Company</Label>
                {form.client_anonymized_name ? (
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center rounded-full bg-muted px-3 py-1 text-sm">
                      {form.client_anonymized_name}
                    </span>
                    {form.client_category && (
                      <span className="inline-flex items-center rounded-full bg-secondary px-2 py-0.5 text-xs">
                        {form.client_category}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground">No company detected</span>
                )}
              </div>
            </div>
            
            <div className="flex gap-3 mt-8">
              <Button variant="outline" onClick={handlePrev} className="flex-1">
                Back
              </Button>
              <Button variant="outline" onClick={handleSkip}>
                Skip
              </Button>
              <Button onClick={handleNext} className="flex-1">
                Next
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Step 3 UI - Company Jargons (moved earlier)
  if (step === 3) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <Card className="w-full max-w-5xl shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl font-semibold">Step 3: Company Jargons</CardTitle>
          </CardHeader>
          <CardContent>
            <ProgressIndicator />
            <StatusHeader />
            <DescriptionStatusDisplay />
            <ActivityLog />
            <div className="space-y-6">
              {jargons.map((jargon) => (
                <div key={jargon.id} className="rounded-md border border-border bg-card p-4">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="grid gap-2">
                      <Label htmlFor={`jargon-${jargon.id}`} className="text-sm font-medium">Company Jargon</Label>
                      <Input id={`jargon-${jargon.id}`} placeholder="e.g., AcmeCorp, internal code name" value={jargon.jargon} onChange={(e) => updateJargon(jargon.id, 'jargon', e.target.value)} />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor={`replacement-${jargon.id}`} className="text-sm font-medium">Replacement</Label>
                      <Input id={`replacement-${jargon.id}`} placeholder="e.g., Company A, Project Alpha" value={jargon.replacement} onChange={(e) => updateJargon(jargon.id, 'replacement', e.target.value)} />
                    </div>
                  </div>
                  <div className="mt-3 flex justify-end">
                    <Button variant="outline" size="sm" onClick={() => removeJargon(jargon.id)} className="text-destructive">Remove</Button>
                  </div>
                </div>
              ))}
              <Button variant="outline" onClick={addJargon} className="w-full border-dashed">Add Jargon Term</Button>
            </div>
            
            <div className="flex gap-3 mt-8">
              <Button variant="outline" onClick={handlePrev} className="flex-1">
                Back
              </Button>
              <Button variant="outline" onClick={handleSkip}>
                Skip
              </Button>
              <Button onClick={() => { runAnonymization().finally(() => handleNext()) }} className="flex-1" disabled={isProcessing}>
                {isProcessing ? 'Anonymizing…' : 'Next'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Step 4 UI - Anonymized Text
  if (step === 4) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <Card className="w-full max-w-4xl shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl font-semibold">Step 4: Anonymized Text</CardTitle>
          </CardHeader>
          <CardContent>
            <ProgressIndicator />
            <StatusHeader />
            <DescriptionStatusDisplay />
            <ActivityLog />
            <div className="grid gap-6">
              <div className="grid gap-2">
                <Label htmlFor="anonymized-text" className="text-sm font-medium">Anonymized Text</Label>
                <div className="relative">
                  <Textarea
                    id="anonymized-text"
                    rows={8}
                    value={anonymizedText}
                    onChange={(e) => setAnonymizedText(e.target.value)}
                    placeholder="Enter or review anonymized text..."
                    className="min-h-[200px]"
                  />
    
                </div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{anonymizedText.length} characters</span>
                  <span>Words: {anonymizedText.split(/\s+/).filter(word => word.length > 0).length}</span>
                </div>
              </div>
              
              {!anonymizedText && (
                <div className="rounded-md border border-dashed border-border p-8 text-center">
                  <p className="mt-2 text-sm text-muted-foreground">
                    {documentDescription 
                      ? "Generate anonymized text from document description and jargons" 
                      : "Please generate document description first, then anonymize the content"}
                  </p>
                  <div className="mt-4 flex gap-2 justify-center">
                    <Button 
                      variant="outline" 
                      onClick={runAnonymization}
                      disabled={isProcessing || !documentDescription.trim()}
                    >
                      {isProcessing ? "Anonymizing..." : "Anonymize Content"}
                    </Button>
                    <Button 
                      variant="outline" 
                      onClick={() => {
                        setAnonymizedText("Enter your content here to be anonymized. This text will be processed to replace personal details, company names, and jargon terms with generic alternatives.")
                      }}
                    >
                      Add Sample Text
                    </Button>
                  </div>
                </div>
              )}
              
              {anonymizedText && (
                <div className="mt-4 space-y-4">
                  {/* Show current anonymization settings */}
                  <div className="rounded-md border border-border bg-muted p-4">
                    <h4 className="text-sm font-medium mb-2">Anonymization Settings</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-sm">
                      <div>
                        <span className="text-muted-foreground">Client Category:</span> 
                        <span className="ml-2 font-medium">{form.client_category || "Not specified"}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Jargons:</span> 
                        <span className="ml-2 font-medium">{jargons.filter(j => j.jargon.trim() && j.replacement.trim()).length} terms</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">AI Context:</span> 
                        <span className={`ml-2 font-medium ${documentDescription ? 'text-green-600' : 'text-gray-400'}`}>
                          {documentDescription ? 'Enhanced' : 'Basic'}
                        </span>
                      </div>
                    </div>
                    {jargons.filter(j => j.jargon.trim() && j.replacement.trim()).length > 0 && (
                      <div className="mt-2">
                        <span className="text-muted-foreground text-sm">Jargon replacements:</span>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {jargons.filter(j => j.jargon.trim() && j.replacement.trim()).map((j, index) => (
                            <span key={index} className="inline-flex items-center rounded-full bg-secondary px-2 py-0.5 text-xs">
                              {j.jargon} → {j.replacement}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  
                  <div className="flex justify-center">
                    <Button 
                      onClick={runAnonymization}
                      disabled={isProcessing}
                      className="px-8"
                    >
                    {isProcessing ? (
                      <>
                        <div className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                        Processing Jargons & Anonymizing...
                      </>
                    ) : (
                      "Anonymize Content"
                    )}
                    </Button>
                  </div>
                </div>
              )}

            </div>
            
            <div className="flex gap-3 mt-8">
              <Button variant="outline" onClick={handlePrev} className="flex-1">
                Back
              </Button>
              <Button variant="outline" onClick={handleSkip}>
                Skip
              </Button>
              <Button onClick={runAnonymization} className="flex-1" disabled={isProcessing}>
                {isProcessing ? (<><div className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent"></div>Processing...</>) : ("Submit")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Default fallback
  return null
}

export default Injest