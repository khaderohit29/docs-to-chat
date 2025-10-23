"use client"

export function ProgressIndicator({ step, total }: { step: number; total: number }) {
  return (
    <div>
      <div className="relative">
        <div className="absolute top-4 left-4 right-4 h-px bg-border" />
        <div
          className="absolute top-4 left-4 h-px bg-primary transition-all duration-300 ease-out"
          style={{ width: `calc(${((step - 1) / (total - 1)) * 100}% - ${((step - 1) / (total - 1)) * 32}px)` }}
        />
        <div className="relative flex justify-between">
          {Array.from({ length: total }).map((_, i) => {
            const n = i + 1
            const isCompleted = n < step
            const isCurrent = n === step
            return (
              <div key={n} className="flex flex-col items-center">
                <div
                  className={[
                    "relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium transition-all",
                    isCompleted
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : isCurrent
                        ? "bg-primary text-primary-foreground shadow-sm ring-4 ring-primary/20"
                        : "bg-background text-muted-foreground border-2 border-border",
                  ].join(" ")}
                >
                  {n}
                </div>
              </div>
            )
          })}
        </div>
      </div>
      <div className="mt-6 text-center">
        <span className="text-sm text-muted-foreground">
          Step {step} of {total}
        </span>
      </div>
    </div>
  )
}
