import { CheckCircle2, AlertCircle, Info } from "lucide-react"

export function ActivityLog({
  entries,
}: {
  entries: Array<{ id: string; kind: "info" | "success" | "error"; message: string; createdAt: number }>
}) {
  if (entries.length === 0) return null
  return (
    <div className="rounded-md border border-border bg-card p-3 mt-6">
      <h4 className="mb-2 text-sm font-medium">Activity</h4>
      <div className="max-h-40 space-y-1 overflow-auto text-xs">
        {entries.map((e) => {
          const color =
            e.kind === "success" ? "text-green-700" : e.kind === "error" ? "text-red-700" : "text-muted-foreground"
          const Icon = e.kind === "success" ? CheckCircle2 : e.kind === "error" ? AlertCircle : Info
          const time = new Date(e.createdAt).toLocaleTimeString()
          return (
            <div key={e.id} className={`flex items-center gap-2 ${color}`}>
              <Icon className="shrink-0 w-3.5 h-3.5" />
              <span className="flex-1">{e.message}</span>
              <span className="shrink-0 text-[10px] text-muted-foreground">{time}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}