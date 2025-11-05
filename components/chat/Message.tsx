"use client"

import { useState } from "react"
import { cls } from "./utils"
import { motion } from "framer-motion"
import { DocumentSearchResult } from "@/lib/types/api"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip"
import { Streamdown } from "streamdown"

interface MessageProps {
  role: "user" | "assistant";
  children: React.ReactNode;
  searchResults?: DocumentSearchResult[];
}

export default function Message({ role, children, searchResults }: MessageProps) {
  const isUser = role === "user"
  const [openDialogIndex, setOpenDialogIndex] = useState<number | null>(null)
  
  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className={cls("flex gap-3", isUser ? "justify-end" : "justify-start")}
    >
      {!isUser && (
        <motion.div 
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.2, delay: 0.1 }}
          className="mt-0.5 grid h-7 w-7 place-items-center rounded-full bg-zinc-900 text-[10px] font-bold text-white dark:bg-white dark:text-zinc-900 shrink-0"
        >
          AI
        </motion.div>
      )}
      <motion.div
        initial={{ scale: 0.95 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.2 }}
        className={cls(
          "max-w-[80%] rounded-2xl px-4 py-2.5 text-sm shadow-sm transition-all duration-200",
          isUser
            ? "bg-accent text-accent-foreground border border-border"
            : "bg-card text-card-foreground border border-border",
        )}
      >
        {children}
        {!isUser && searchResults && searchResults.length > 0 && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            transition={{ duration: 0.3, delay: 0.2 }}
            className="mt-3 pt-3 border-t border-zinc-200 dark:border-zinc-700"
          >
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">
              Sources ({searchResults.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {searchResults.map((result, idx) => {
                const title = result.anonymized_title || result.file_name
                return (
                  <motion.div 
                    key={idx}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.2, delay: 0.3 + idx * 0.05 }}
                    className="min-w-0 max-w-full"
                  >
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          onClick={() => setOpenDialogIndex(idx)}
                          className="w-fit max-w-full text-left text-xs px-2.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-800/50 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer group"
                        >
                          <div className="font-medium text-zinc-700 dark:text-zinc-300 truncate max-w-full">
                            {title}
                          </div>
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="max-w-md">
                        <p className="break-words">{title}</p>
                      </TooltipContent>
                    </Tooltip>
                  </motion.div>
                )
              })}
            </div>
            {openDialogIndex !== null && searchResults && (
              <Dialog open={openDialogIndex !== null} onOpenChange={(open) => !open && setOpenDialogIndex(null)}>
                <DialogContent className="min-w-4xl w-full max-h-[80vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle className="break-words font-normal">
                      {searchResults[openDialogIndex]?.anonymized_title || searchResults[openDialogIndex]?.file_name}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-zinc-500 dark:text-zinc-400">
                      Source {openDialogIndex + 1} of {searchResults.length}
                      {searchResults[openDialogIndex]?.similarity_score && (
                        <span className="ml-2">
                          • {(searchResults[openDialogIndex].similarity_score * 100).toFixed(0)}% match
                        </span>
                      )}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="mt-4">
                    <div className="text-sm text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap break-words">
                      <Streamdown parseIncompleteMarkdown={true}>{searchResults[openDialogIndex]?.snippet}</Streamdown>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            )}
          </motion.div>
        )}
      </motion.div>
      {isUser && (
        <motion.div 
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.2, delay: 0.1 }}
          className="mt-0.5 grid h-7 w-7 place-items-center rounded-full bg-primary text-primary-foreground text-[10px] font-semibold shadow-sm shrink-0 ring-1 ring-ring/20"
        >
          JD
        </motion.div>
      )}
    </motion.div>
  )
}

