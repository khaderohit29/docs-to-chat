"use client"

import type React from "react"
import { Plus, Trash, Trash2, X } from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import type { Jargon } from "@/components/ingest/types"

export function StepJargons({
  jargons,
  setJargons,
  onBack,
  onNext,
  isProcessing,
}: {
  jargons: Jargon[]
  setJargons: React.Dispatch<React.SetStateAction<Jargon[]>>
  onBack: () => void
  onNext: () => void | Promise<void>
  isProcessing: boolean
}) {
  const addJargon = () => setJargons((list) => [...list, { id: Date.now().toString(), jargon: "", replacement: "" }])

  const removeJargon = (id: string) => setJargons((list) => list.filter((j) => j.id !== id))

  const updateJargon = (id: string, field: "jargon" | "replacement", value: string) =>
    setJargons((list) => list.map((j) => (j.id === id ? { ...j, [field]: value } : j)))

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl font-semibold">Step 3: Company Jargons</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {jargons.map((j) => (
            <div key={j.id} className="flex items-start gap-3 rounded-md border border-border bg-card p-4">
              <div className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor={`jargon-${j.id}`}>Company Jargon</Label>
                  <Input
                    id={`jargon-${j.id}`}
                    placeholder="e.g., AcmeCorp, internal code name"
                    value={j.jargon}
                    onChange={(e) => updateJargon(j.id, "jargon", e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor={`replacement-${j.id}`}>Replacement</Label>
                  <Input
                    id={`replacement-${j.id}`}
                    placeholder="e.g., Company A, Project Alpha"
                    value={j.replacement}
                    onChange={(e) => updateJargon(j.id, "replacement", e.target.value)}
                  />
                </div>
              </div>
              <button
                onClick={() => removeJargon(j.id)}
                className="mt-8 text-muted-foreground transition-colors hover:text-destructive"
                aria-label="Remove jargon"
              >
                <Trash2 size={20} className="h-5 w-5 text-destructive" />
              </button>
            </div>
          ))}

          <Button variant="outline" onClick={addJargon} className="w-full border-dashed bg-transparent">
            <Plus size={20} className="h-5 w-5" /> Add Jargon Term
          </Button>
        </div>

        <div className="mt-8 flex gap-3">
          <Button variant="outline" onClick={onBack} className="flex-1 bg-transparent">
            Back
          </Button>
          <Button onClick={onNext} className="flex-1" disabled={isProcessing}>
            {isProcessing ? "Anonymizing…" : "Next"}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
