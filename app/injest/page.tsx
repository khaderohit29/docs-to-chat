"use client"

import React from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

const Injest = () => {
  const router = useRouter()
  const searchParams = useSearchParams()
  const step = Number(searchParams.get("step") || 1)
  const id = searchParams.get("id") || ""

  // Step 1: File upload
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null)
  const [isUploading, setIsUploading] = React.useState(false)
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

  // Options for dropdowns (from image)
  const yearOptions = ["2023", "2024-2025"]
  const marketOptions = ["Thailand", "Italy", "China", "India"]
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

  // Handlers
  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    console.log("File changed")
    if (!(event.target.files && event.target.files[0])) return

    const file = event.target.files[0]
    setSelectedFile(file)

    // Upload to backend and prefill metadata
    try {
      setIsUploading(true)
      const formData = new FormData()
      formData.append("file", file)
      const res = await fetch("http://localhost:8000/extract-metadata", {
        method: "POST",
        body: formData,
      })
      if (!res.ok) throw new Error(await res.text())
      const data = await res.json()
      const meta = data?.metadata || {}
      setForm((f) => ({
        ...f,
        anonymized_title: meta.title || f.anonymized_title,
        team_access_region: meta.region || f.team_access_region,
        year_of_study: meta.year || f.year_of_study,
        client_anonymized_name: meta.company_name || f.client_anonymized_name,
        client_category: meta.company_category || f.client_category,
      }))
      // advance to step 2 automatically if file uploaded
      router.push(`?step=${2}${id ? `&id=${id}` : ""}`)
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

  // Step 1 UI
  if (step === 1) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-100 dark:bg-gray-900 p-4">
        <Card className="w-full max-w-2xl">
          <CardHeader>
            <CardTitle className="text-2xl font-bold">Step 1: Upload File</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="file">Select File</Label>
                <Input id="file" type="file" onChange={handleFileChange} />
              </div>
              {selectedFile && <p className="text-sm text-green-600">Selected file: {selectedFile.name}</p>}
              <Button onClick={handleNext} disabled={!selectedFile || isUploading}>
                Next
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Step 2 UI
  if (step === 2) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-100 dark:bg-gray-900 p-4">
        <Card className="w-full max-w-2xl">
          <CardHeader>
            <CardTitle className="text-2xl font-bold">Step 2: Enter Metadata</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="grid gap-2 md:col-span-2">
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  placeholder="Title"
                  value={form.anonymized_title}
                  onChange={(e) => setForm((f) => ({ ...f, anonymized_title: e.target.value }))}
                />
              </div>
              <div className="grid gap-2 md:col-span-1">
                <Label htmlFor="year-of-study">Year of Study</Label>
                <Input
                  id="year-of-study"
                  type="number"
                  inputMode="numeric"
                  placeholder="e.g., 2018"
                  value={form.year_of_study}
                  onChange={(e) => setForm((f) => ({ ...f, year_of_study: e.target.value }))}
                />
              </div>
              <div className="grid gap-2 md:col-span-1">
                <Label htmlFor="region">Region</Label>
                <Input
                  id="region"
                  placeholder="e.g., Thailand"
                  value={form.team_access_region}
                  onChange={(e) => setForm((f) => ({ ...f, team_access_region: e.target.value }))}
                />
              </div>
              <div className="grid gap-2 md:col-span-1">
                <Label htmlFor="client-category">Client Category</Label>
                <Select
                  value={form.client_category}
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
              <div className="grid gap-2 md:col-span-2">
                <Label>Detected Company</Label>
                {form.client_anonymized_name ? (
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center rounded-full bg-gray-200 px-3 py-1 text-sm font-medium dark:bg-gray-800">
                      {form.client_anonymized_name}
                    </span>
                    {form.client_category ? (
                      <span className="inline-flex items-center rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800 dark:bg-blue-900 dark:text-blue-100">
                        {form.client_category}
                      </span>
                    ) : null}
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground">No company detected</span>
                )}
              </div>
              <div className="grid gap-2 md:col-span-1">
                <Label htmlFor="study-type">Study Type</Label>
                <Select
                  value={form.study_type}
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
              <div className="grid gap-2 md:col-span-1">
                <Label htmlFor="research-methodology">Research Methodology</Label>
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
              <div className="grid gap-2 md:col-span-1">
                <Label htmlFor="consumer-segment">Consumer Segment</Label>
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
              <div className="grid gap-2 md:col-span-1">
                <Label htmlFor="miscellaneous-tag">Miscellaneous Tag</Label>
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
            </div>
            <div className="flex gap-2 mt-6">
              <Button variant="outline" onClick={handlePrev}>
                Back
              </Button>
              <Button onClick={handleNext}>Next</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Step 3 UI
  if (step === 3) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-100 dark:bg-gray-900 p-4">
        <Card className="w-full max-w-2xl">
          <CardHeader>
            <CardTitle className="text-2xl font-bold">Step 3: Anonymized Text</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="anonymized-text">Anonymized Text</Label>
                <Textarea
                  id="anonymized-text"
                  rows={6}
                  value={anonymizedText}
                  onChange={(e) => setAnonymizedText(e.target.value)}
                  placeholder="Enter or review anonymized text..."
                />
              </div>
            </div>
            <div className="flex gap-2 mt-6">
              <Button variant="outline" onClick={handlePrev}>
                Back
              </Button>
              <Button>Submit</Button>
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
