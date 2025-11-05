"use client"
import { useState } from "react"
import { User, HelpCircle, LogOut } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"

interface SettingsPopoverProps {
  children: React.ReactNode;
}

export default function SettingsPopover({ children }: SettingsPopoverProps) {
  const [open, setOpen] = useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="start" side="top">
        <div className="p-4">
          {/* User Info Section */}
          <div className="mb-4">
            <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 mb-1">j@gmail.com</div>
            <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-400">
              <User className="h-3.5 w-3.5" />
              <span className="text-xs">Administrator</span>
            </div>
          </div>

          {/* Divider */}
          <div className="border-t border-zinc-200 dark:border-zinc-700 mb-3"></div>

          {/* Settings Actions */}
          <div className="space-y-1">
            <button className="flex items-center gap-3 w-full p-2 text-sm text-left hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors">
              <HelpCircle className="h-4 w-4 text-zinc-600 dark:text-zinc-400" />
              <span>Get help</span>
            </button>

            <button className="flex items-center gap-3 w-full p-2 text-sm text-left hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors text-red-600 dark:text-red-400">
              <LogOut className="h-4 w-4" />
              <span>Log out</span>
            </button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}

