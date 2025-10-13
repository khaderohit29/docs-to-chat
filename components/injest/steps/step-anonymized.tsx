"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import type { InjestForm, Jargon } from "@/components/injest/types"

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
          <Textarea
            id="anonymized-text"
            rows={10}
            value={anonymizedText}
            onChange={(e) => setAnonymizedText(e.target.value)}
            placeholder="Enter or review anonymized text..."
            className="min-h-[220px]"
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{anonymizedText.length} characters</span>
            <span>Words: {words}</span>
          </div>
        </div>

        {!anonymizedText && (
          <div className="rounded-md border border-dashed border-border p-6 text-center">
            <p className="mt-2 text-sm text-muted-foreground">
              {hasDescription
                ? "Generate anonymized text from document description and jargons"
                : "Please generate a document description first, then anonymize the content"}
            </p>
            <div className="mt-4 flex justify-center gap-2">
              <Button variant="outline" onClick={onAnonymize} disabled={isProcessing || !hasDescription}>
                {isProcessing ? "Anonymizing..." : "Anonymize Content"}
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  setAnonymizedText(
                    "Enter your content here to be anonymized. This text will be processed to replace personal details, company names, and jargon terms with generic alternatives.",
                  )
                }
              >
                Add Sample Text
              </Button>
            </div>
          </div>
        )}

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

            <div className="flex justify-center">
              <Button onClick={onAnonymize} disabled={isProcessing} className="px-8">
                {isProcessing ? "Processing…" : "Anonymize Content"}
              </Button>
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
