"use client"
import { useState, useEffect } from "react"
import { Paperclip, Bot, Search, Globe, FileText, Check } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"

interface ComposerActionsPopoverProps {
  children: React.ReactNode;
  useFullContext?: boolean;
  onFullContextChange?: (enabled: boolean) => void;
}

export default function ComposerActionsPopover({ 
  children, 
  useFullContext = true,
  onFullContextChange 
}: ComposerActionsPopoverProps) {
  const [open, setOpen] = useState(false)
  const [fullContextEnabled, setFullContextEnabled] = useState(useFullContext)

  // Sync with prop changes
  useEffect(() => {
    setFullContextEnabled(useFullContext)
  }, [useFullContext])

  const handleFullContextToggle = () => {
    const newValue = !fullContextEnabled
    setFullContextEnabled(newValue)
    onFullContextChange?.(newValue)
    setOpen(false)
  }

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
            
            {/* Full Context Toggle */}
            <div className="border-t border-zinc-200 dark:border-zinc-700 mt-2 pt-2">
              <button
                onClick={handleFullContextToggle}
                className="flex items-center gap-3 w-full p-3 text-sm text-left hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors"
              >
                <FileText className="h-4 w-4" />
                <div className="flex-1">
                  <div className="font-medium">Enter context whenever possible</div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Use full document content when token count allows
                  </div>
                </div>
                <div className={`flex items-center justify-center w-5 h-5 rounded border-2 transition-colors ${
                  fullContextEnabled 
                    ? 'bg-zinc-900 border-zinc-900 dark:bg-white dark:border-white' 
                    : 'border-zinc-300 dark:border-zinc-600'
                }`}>
                  {fullContextEnabled && (
                    <Check className="h-3 w-3 text-white dark:text-zinc-900" />
                  )}
                </div>
              </button>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}

