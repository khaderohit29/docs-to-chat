"use client"

import { useState, forwardRef, useImperativeHandle, useRef } from "react"
import { Pencil, RefreshCw, Check, X, Square, Filter } from "lucide-react"
import Message from "./Message"
import Composer from "./Composer"
import { cls, timeAgo } from "./utils"
import { useSearchDocuments, useGetAllDocuments } from "@/lib/hooks/api"
import { Streamdown } from "streamdown"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

function ThinkingMessage({ onPause }) {
  return (
    <Message role="assistant">
      <div className="flex items-center gap-3 min-w-[200px]">
        <div className="flex items-center gap-1.5">
          <div className="h-2 w-2 animate-bounce rounded-full bg-blue-500 dark:bg-blue-400 [animation-delay:-0.3s]"></div>
          <div className="h-2 w-2 animate-bounce rounded-full bg-blue-500 dark:bg-blue-400 [animation-delay:-0.15s]"></div>
          <div className="h-2 w-2 animate-bounce rounded-full bg-blue-500 dark:bg-blue-400"></div>
        </div>
        <span className="text-sm text-zinc-600 dark:text-zinc-400 font-medium">Thinking...</span>
        <button
          onClick={onPause}
          className="ml-auto inline-flex items-center gap-1 rounded-full border border-zinc-300 px-2.5 py-1 text-xs text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800 transition-colors"
          aria-label="Pause thinking"
        >
          <Square className="h-3 w-3" /> Pause
        </button>
      </div>
    </Message>
  )
}

const ChatPane = forwardRef(function ChatPane(
  { 
    conversation, 
    onSend, 
    onEditMessage, 
    onResendMessage, 
    isThinking, 
    onPauseThinking, 
    setIsThinking, 
    setThinkingConvId, 
    conversationId,
    documentFilters = [],
    onClearFilters
  },
  ref,
) {
  const [editingId, setEditingId] = useState(null)
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState(false)
  const [metadataFilters, setMetadataFilters] = useState({})
  const [sqlMode, setSqlMode] = useState(false)
  const composerRef = useRef(null)
  
  const searchDocuments = useSearchDocuments()
  const { data: documentsData } = useGetAllDocuments()
  
  // Get document names for display
  const getDocumentName = (docId) => {
    const doc = documentsData?.documents?.find(d => d.id === docId)
    return doc?.file_name || doc?.anonymized_title || docId
  }

  useImperativeHandle(
    ref,
    () => ({
      insertTemplate: (templateContent) => {
        composerRef.current?.insertTemplate(templateContent)
      },
    }),
    [],
  )

  if (!conversation) return null

  const messages = Array.isArray(conversation.messages) ? conversation.messages : []
  const count = messages.length || conversation.messageCount || 0

  function startEdit(m) {
    setEditingId(m.id)
    setDraft(m.content)
  }
  function cancelEdit() {
    setEditingId(null)
    setDraft("")
  }
  function saveEdit() {
    if (!editingId) return
    onEditMessage?.(editingId, draft)
    cancelEdit()
  }
  function saveAndResend() {
    if (!editingId) return
    onEditMessage?.(editingId, draft)
    onResendMessage?.(editingId)
    cancelEdit()
  }

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
        <div className="mx-auto max-w-3xl space-y-5">
          <div className="mb-2 text-3xl font-serif tracking-tight sm:text-4xl md:text-5xl">
            <span className="block leading-[1.05] font-sans text-2xl">{conversation.title}</span>
          </div>
          <div className="mb-4 text-sm text-zinc-500 dark:text-zinc-400">
            Updated {timeAgo(conversation.updatedAt)} · {count} messages
          </div>
          
          {/* Active Filters Display */}
          {documentFilters && documentFilters.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 p-3 rounded-lg border border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/30">
              <Filter className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span className="text-xs font-medium text-blue-700 dark:text-blue-300">
                Filtering by {documentFilters.length} document{documentFilters.length !== 1 ? 's' : ''}:
              </span>
              {documentFilters.slice(0, 3).map((docId) => (
                <Badge key={docId} variant="secondary" className="text-xs">
                  {getDocumentName(docId)}
                </Badge>
              ))}
              {documentFilters.length > 3 && (
                <Badge variant="secondary" className="text-xs">
                  +{documentFilters.length - 3} more
                </Badge>
              )}
              {onClearFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onClearFilters}
                  className="h-6 px-2 text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400"
                >
                  Clear filters
                </Button>
              )}
            </div>
          )}


        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="mb-4 grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-zinc-800 dark:to-zinc-700">
              <svg className="h-8 w-8 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </div>
            <h3 className="mb-2 text-lg font-medium text-zinc-900 dark:text-zinc-100">Start a conversation</h3>
            <p className="text-center text-sm text-zinc-500 dark:text-zinc-400 max-w-md">
              Say hello to begin chatting with your AI assistant. Ask questions, get help, or explore what's possible.
            </p>
          </div>
        ) : (
          <>
            {messages.map((m) => (
              <div key={m.id} className="space-y-2">
                {editingId === m.id ? (
                  <div className={cls("rounded-2xl border p-2", "border-zinc-200 dark:border-zinc-800")}>
                    <textarea
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      className="w-full resize-y rounded-xl bg-transparent p-2 text-sm outline-none"
                      rows={3}
                    />
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        onClick={saveEdit}
                        className="inline-flex items-center gap-1 rounded-full bg-zinc-900 px-3 py-1.5 text-xs text-white dark:bg-white dark:text-zinc-900"
                      >
                        <Check className="h-3.5 w-3.5" /> Save
                      </button>
                      <button
                        onClick={saveAndResend}
                        className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs"
                      >
                        <RefreshCw className="h-3.5 w-3.5" /> Save & Resend
                      </button>
                      <button
                        onClick={cancelEdit}
                        className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs"
                      >
                        <X className="h-3.5 w-3.5" /> Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <Message role={m.role} searchResults={m.searchResults}>
                    <div className="whitespace-pre-wrap"><Streamdown>{m.content}</Streamdown></div>
                    {m.role === "user" && (
                      <div className="mt-1 flex gap-2 text-[11px] text-zinc-500">
                        <button className="inline-flex items-center gap-1 hover:underline" onClick={() => startEdit(m)}>
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </button>
                        <button
                          className="inline-flex items-center gap-1 hover:underline"
                          onClick={() => onResendMessage?.(m.id)}
                        >
                          <RefreshCw className="h-3.5 w-3.5" /> Resend
                        </button>
                      </div>
                    )}
                  </Message>
                )}
              </div>
            ))}
            {isThinking && <ThinkingMessage onPause={onPauseThinking} />}
          </>
        )}
        </div>
      </div>

      <Composer
        ref={composerRef}
        onSend={async (text) => {
          if (!text.trim()) return
          setBusy(true)
          
          // OPTIMISTIC UI: Add user message immediately
          await onSend?.(text, null, [])
          
          setIsThinking(true)
          setThinkingConvId(conversationId)
          
          try {
            // Search documents and get AI response with metadata filters and document filters
            const result = await searchDocuments.mutateAsync({
              query: text,
              limit: 10,
              filters: { ...metadataFilters, force_sql_mode: sqlMode },
              document_ids: documentFilters.length > 0 ? documentFilters : undefined
            })
            
            // Add AI response after receiving it
            await onSend?.(
              null, 
              result.ai_response || "I couldn't find relevant information for your query.",
              result.results || []
            )
          } catch (error) {
            console.error('Search error:', error)
            await onSend?.(null, "Sorry, I encountered an error while searching. Please try again.", [])
          } finally {
            setBusy(false)
            setIsThinking(false)
            setThinkingConvId(null)
          }
        }}
        busy={busy}
        filters={metadataFilters}
        onFiltersChange={setMetadataFilters}
        sqlMode={sqlMode}
        onSqlModeChange={() => setSqlMode(!sqlMode)}
      />
    </div>
  )
})

export default ChatPane
