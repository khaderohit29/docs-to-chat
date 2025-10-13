"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import type { InjestForm, Jargon } from "@/components/injest/types"
import ReactMarkdown from "react-markdown"

export function StepAnonymized({
  anonymizedText,
  setAnonymizedText,
  form,
  jargons,
  hasDescription,
  isProcessing,
  onAnonymize,
  onBack,
  onSubmit,
}: {
  anonymizedText: string
  setAnonymizedText: (t: string) => void
  form: InjestForm
  jargons: Jargon[]
  hasDescription: boolean
  isProcessing: boolean
  onAnonymize: () => void
  onBack: () => void
  onSubmit: () => void
}) {
  const words = anonymizedText.split(/\s+/).filter((w) => w.length > 0).length

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl font-semibold">Step 4: Anonymized Text</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-6">
        <div className="grid gap-2">
          <Label htmlFor="anonymized-text">Anonymized Text</Label>

          <Tabs defaultValue="edit" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="edit">Edit</TabsTrigger>
              <TabsTrigger value="preview">Preview</TabsTrigger>
            </TabsList>
            
            <TabsContent value="edit" className="mt-2">
              <Textarea
                id="anonymized-text"
                rows={10}
                value={anonymizedText}
                onChange={(e) => setAnonymizedText(e.target.value)}
                placeholder="Enter or review anonymized text... (Supports Markdown)"
                className="min-h-[300px] font-mono text-sm"
              />
            </TabsContent>
            
            <TabsContent value="preview" className="mt-2">
              <ScrollArea className="h-[300px] rounded-md border border-border bg-background p-4">
                {anonymizedText ? (
                  <div className="prose prose-sm max-w-none dark:prose-invert text-sm">
                    <ReactMarkdown>{anonymizedText}</ReactMarkdown>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No content to preview. Switch to Edit tab to add content.</p>
                )}
              </ScrollArea>
            </TabsContent>
          </Tabs>

          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{anonymizedText.length} characters</span>
            <span>Words: {words}</span>
          </div>
        </div>


        {!!anonymizedText && (
          <div className="space-y-4">
            <div className="rounded-md border border-border bg-muted p-4">
              <h4 className="mb-2 text-sm font-medium">Anonymization Settings</h4>
              <div className="grid grid-cols-1 gap-2 text-sm md:grid-cols-3">
                <div>
                  <span className="text-muted-foreground">Client Categories:</span>
                  <span className="ml-2 font-medium">
                    {form.client_categories.length ? form.client_categories.join(", ") : "Not specified"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Jargons:</span>
                  <span className="ml-2 font-medium">
                    {jargons.filter((j) => j.jargon.trim() && j.replacement.trim()).length} terms
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">AI Context:</span>
                  <span className="ml-2 font-medium">{hasDescription ? "Enhanced" : "Basic"}</span>
                </div>
              </div>
              {jargons.filter((j) => j.jargon.trim() && j.replacement.trim()).length > 0 && (
                <div className="mt-2">
                  <span className="text-sm text-muted-foreground">Jargon replacements:</span>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {jargons
                      .filter((j) => j.jargon.trim() && j.replacement.trim())
                      .map((j) => (
                        <span
                          key={j.id}
                          className="inline-flex items-center rounded-full bg-secondary px-2 py-0.5 text-xs"
                        >
                          {j.jargon} → {j.replacement}
                        </span>
                      ))}
                  </div>
                </div>
              )}
            </div>

          </div>
        )}

        <div className="mt-4 flex gap-3">
          <Button variant="outline" onClick={onBack} className="flex-1 bg-transparent">
            Back
          </Button>
          <Button onClick={onSubmit} className="flex-1" disabled={isProcessing || !anonymizedText.trim()}>
            {isProcessing ? "Submitting..." : "Submit to Database"}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
