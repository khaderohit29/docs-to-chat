"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"

export function StepText({
  anonymizedText,
  setAnonymizedText,
  info,
  onAnonymize,
  onPrev,
  onSkip,
  onSubmit,
}: {
  anonymizedText: string
  setAnonymizedText: (v: string) => void
  info: {
    clientCategories: string[]
    jargonsCount: number
    enhancedContext: boolean
    isProcessing: boolean
  }
  onAnonymize: () => void
  onPrev: () => void
  onSkip: () => void
  onSubmit: () => void
}) {
  const wordCount = anonymizedText.split(/\s+/).filter((w) => w.length > 0).length

  return (
    <Card className="w-full shadow-sm">
      <CardHeader>
        <CardTitle className="text-xl font-semibold">Step 4: Anonymized Text</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid gap-6">
          <div className="grid gap-2">
            <Label htmlFor="anonymized-text" className="text-sm font-medium">
              Anonymized Text
            </Label>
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
              <span>Words: {wordCount}</span>
            </div>
          </div>

          {!anonymizedText && (
            <div className="rounded-md border border-dashed border-border p-8 text-center">
              <p className="mt-2 text-sm text-muted-foreground">
                {info.enhancedContext
                  ? "Generate anonymized text from description and jargons"
                  : "Generate document description first, then anonymize"}
              </p>
              <div className="mt-4 flex gap-2 justify-center">
                <Button variant="outline" onClick={onAnonymize} disabled={info.isProcessing || !info.enhancedContext}>
                  {info.isProcessing ? "Anonymizing..." : "Anonymize Content"}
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

          {anonymizedText && (
            <div className="rounded-md border border-border bg-muted p-4">
              <h4 className="text-sm font-medium mb-2">Anonymization Settings</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-sm">
                <div>
                  <span className="text-muted-foreground">Client Categories:</span>
                  <span className="ml-2 font-medium">
                    {info.clientCategories.length > 0 ? info.clientCategories.join(", ") : "Not specified"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Jargons:</span>
                  <span className="ml-2 font-medium">{info.jargonsCount} terms</span>
                </div>
                <div>
                  <span className="text-muted-foreground">AI Context:</span>
                  <span className={`ml-2 font-medium ${info.enhancedContext ? "text-green-600" : "text-gray-400"}`}>
                    {info.enhancedContext ? "Enhanced" : "Basic"}
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-center">
            <Button onClick={onAnonymize} disabled={info.isProcessing} className="px-8">
              {info.isProcessing ? (
                <>
                  <div className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                  Processing…
                </>
              ) : (
                "Anonymize Content"
              )}
            </Button>
          </div>

          <div className="flex gap-3">
            <Button variant="outline" onClick={onPrev} className="flex-1 bg-transparent">
              Back
            </Button>
            <Button variant="outline" onClick={onSkip}>
              Skip
            </Button>
            <Button onClick={onSubmit} className="flex-1" disabled={info.isProcessing || !anonymizedText.trim()}>
              {info.isProcessing ? (
                <>
                  <div className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent"></div>
                  Submitting...
                </>
              ) : (
                "Submit to Database"
              )}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
