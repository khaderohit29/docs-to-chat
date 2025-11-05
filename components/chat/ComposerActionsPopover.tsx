"use client"
import { useState } from "react"
import { Paperclip, Bot, Search, Globe } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"

interface ComposerActionsPopoverProps {
  children: React.ReactNode;
}

export default function ComposerActionsPopover({ children }: ComposerActionsPopoverProps) {
  const [open, setOpen] = useState(false)

  const actions = [
    {
      icon: Paperclip,
      label: "Add photos & files",
      action: () => console.log("Add photos & files"),
    },
    {
      icon: Bot,
      label: "Agent mode",
      badge: "NEW",
      action: () => console.log("Agent mode"),
    },
    {
      icon: Search,
      label: "Deep research",
      action: () => console.log("Deep research"),
    },
    {
      icon: Globe,
      label: "Web search",
      action: () => console.log("Web search"),
    },
  ]

  const handleAction = (action: () => void) => {
    action()
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="start" side="top">
        <div className="p-3">
          <div className="space-y-1">
            {actions.map((action, index) => {
              const IconComponent = action.icon
              return (
                <button
                  key={index}
                  onClick={() => handleAction(action.action)}
                  className="flex items-center gap-3 w-full p-3 text-sm text-left hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors"
                >
                  <IconComponent className="h-4 w-4" />
                  <span>{action.label}</span>
                  {action.badge && (
                    <span className="ml-auto px-2 py-0.5 text-xs bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300 rounded-full">
                      {action.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}

