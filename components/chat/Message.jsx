import { cls } from "./utils"

export default function Message({ role, children, searchResults }) {

  const isUser = role === "user"
  
  return (
    <div className={cls("flex gap-3", isUser ? "justify-end" : "justify-start")}>
      {!isUser && (
        <div className="mt-0.5 grid h-7 w-7 place-items-center rounded-full bg-zinc-900 text-[10px] font-bold text-white dark:bg-white dark:text-zinc-900">
          AI
        </div>
      )}
      <div
        className={cls(
          "max-w-[80%] rounded-2xl px-3 py-2 text-sm shadow-sm",
          isUser
            ? "bg-background text-primary "
            : "bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-800",
        )}
      >
        {children}
        {!isUser && searchResults && searchResults.length > 0 && (
          <div className="mt-3 pt-3 border-t border-zinc-200 dark:border-zinc-700">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">
              Sources ({searchResults.length})
            </p>
            <div className="space-y-2">
              {searchResults.slice(0, 3).map((result, idx) => (
                <div key={idx} className="text-xs p-2 rounded-lg bg-zinc-50 dark:bg-zinc-800/50">
                  <div className="font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    {result.anonymized_title || result.file_name}
                  </div>
                  <div className="text-zinc-500 dark:text-zinc-400 line-clamp-2">
                    {result.snippet}
                  </div>
                  {result.similarity_score && (
                    <div className="mt-1 text-[10px] text-zinc-400">
                      Relevance: {(result.similarity_score * 100).toFixed(0)}%
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      {isUser && (
        <div className="mt-0.5 grid h-7 w-7 place-items-center rounded-full bg-zinc-900 text-[10px] font-bold text-white dark:bg-white dark:text-zinc-900">
          JD
        </div>
      )}
    </div>
  )
}
