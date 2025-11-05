import { cls } from "./utils"
import { motion } from "framer-motion"
import { DocumentSearchResult } from "@/lib/types/api"

interface MessageProps {
  role: "user" | "assistant";
  children: React.ReactNode;
  searchResults?: DocumentSearchResult[];
}

export default function Message({ role, children, searchResults }: MessageProps) {
  const isUser = role === "user"
  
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
          "max-w-[80%] rounded-2xl px-3 py-2 text-sm shadow-sm transition-all duration-200",
          isUser
            ? "bg-background text-primary"
            : "bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-800",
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
            <div className="space-y-2">
              {searchResults.slice(0, 3).map((result, idx) => (
                <motion.div 
                  key={idx}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2, delay: 0.3 + idx * 0.05 }}
                  className="text-xs p-2 rounded-lg bg-zinc-50 dark:bg-zinc-800/50 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <div className="font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    {result.anonymized_title || result.file_name}
                  </div>
                  <div className="text-zinc-500 dark:text-zinc-400 line-clamp-2">
                    {result.snippet}
                  </div>
                  {result.similarity_score && (
                    <div className="mt-1 flex items-center gap-2">
                      <div className="flex-1 h-1 bg-zinc-200 dark:bg-zinc-700 rounded-full overflow-hidden">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: `${result.similarity_score * 100}%` }}
                          transition={{ duration: 0.5, delay: 0.5 + idx * 0.05 }}
                          className="h-full bg-blue-500 dark:bg-blue-400"
                        />
                      </div>
                      <span className="text-[10px] text-zinc-400 min-w-[32px] text-right">
                        {(result.similarity_score * 100).toFixed(0)}%
                      </span>
                    </div>
                  )}
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </motion.div>
      {isUser && (
        <motion.div 
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.2, delay: 0.1 }}
          className="mt-0.5 grid h-7 w-7 place-items-center rounded-full bg-zinc-900 text-[10px] font-bold text-white dark:bg-white dark:text-zinc-900 shrink-0"
        >
          JD
        </motion.div>
      )}
    </motion.div>
  )
}

