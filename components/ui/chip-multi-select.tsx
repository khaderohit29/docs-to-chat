"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Label } from "@/components/ui/label"

export function ChipMultiSelect({
  options,
  values,
  onChange,
  placeholder,
}: {
  options: Array<{ label: string; value: string }>
  values: string[]
  onChange: (values: string[]) => void
  placeholder?: string
}) {
  const [open, setOpen] = React.useState(false)
  const toggle = (val: string) => {
    if (values.includes(val)) onChange(values.filter((v) => v !== val))
    else onChange([...values, val])
  }

  return (
    <div>
      <Button variant="outline" className="w-full justify-between bg-transparent" onClick={() => setOpen((o) => !o)}>
        <span className="truncate">
          {values.length ? `${values.length} selected` : placeholder || "Select options"}
        </span>
        <span className="text-xs text-muted-foreground">▼</span>
      </Button>

      {open && (
        <Card className="mt-2 max-h-56 overflow-auto p-2">
          <ul className="space-y-1">
            {options.map((opt) => {
              const checked = values.includes(opt.value)
              return (
                <li key={opt.value} className="flex items-center gap-2 px-1 py-1">
                  <input
                    id={`opt-${opt.value}`}
                    type="checkbox"
                    className="h-4 w-4"
                    checked={checked}
                    onChange={() => toggle(opt.value)}
                  />
                  <Label htmlFor={`opt-${opt.value}`} className="text-sm">
                    {opt.label}
                  </Label>
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      {!!values.length && (
        <div className="mt-2 flex flex-wrap gap-1">
          {values.map((v) => {
            const label = options.find((o) => o.value === v)?.label || v
            return (
              <span key={v} className="inline-flex items-center rounded-full bg-secondary px-2 py-0.5 text-xs">
                {label}
              </span>
            )
          })}
        </div>
      )}
    </div>
  )
}
