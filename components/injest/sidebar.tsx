"use client"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

export function InjestSidebar({
  steps,
  currentStep,
  onNavigate,
  statuses,
}: {
  steps: Array<{ number: number; label: string }>
  currentStep: number
  onNavigate: (step: number) => void
  statuses: {
    file: boolean
    description: boolean
    anonymized: boolean
    isUploading?: boolean
    isGenerating?: boolean
    isProcessing?: boolean
  }
}) {
  return (
    <aside className="border-r border-border bg-sidebar p-4">
      <div className="mb-4">
        <h2 className="text-sm font-medium">Ingestion Wizard</h2>
        <p className="text-xs text-muted-foreground">Follow the steps to anonymize and submit.</p>
      </div>

      <nav className="space-y-1">
        {steps.map((s) => (
          <Button
            key={s.number}
            variant={s.number === currentStep ? "default" : "ghost"}
            className={cn("w-full justify-start", s.number === currentStep ? "" : "text-muted-foreground")}
            onClick={() => onNavigate(s.number)}
          >
            <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-full border border-border text-[11px]">
              {s.number}
            </span>
            {s.label}
          </Button>
        ))}
      </nav>

      <div className="mt-6 space-y-2">
        <StatusPill
          ok={statuses.file}
          label={statuses.isUploading ? "Uploading…" : statuses.file ? "File ready" : "No file"}
        />
        <StatusPill
          ok={statuses.description}
          label={statuses.isGenerating ? "Analyzing…" : statuses.description ? "Description ready" : "No description"}
        />
        <StatusPill
          ok={statuses.anonymized}
          label={statuses.isProcessing ? "Processing…" : statuses.anonymized ? "Anonymized" : "Not anonymized"}
        />
      </div>
    </aside>
  )
}

function StatusPill({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={cn(
        "inline-flex w-full items-center justify-center rounded-md border px-2 py-1 text-xs",
        ok ? "bg-green-50 text-green-700 border-green-200" : "bg-muted text-muted-foreground border-border",
      )}
    >
      {label}
    </span>
  )
}
