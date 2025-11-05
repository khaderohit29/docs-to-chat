"use client"

import { useState, forwardRef, useImperativeHandle, useRef } from "react"
import { Pencil, RefreshCw, Check, X, Square, Filter, FileText } from "lucide-react"
import Message from "./Message"
import Composer, { ComposerHandle } from "./Composer"
import { cls, timeAgo } from "./utils"
import { useSearchDocuments, useGetAllDocuments } from "@/lib/hooks/api"
import { Streamdown } from "streamdown"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { DocumentSearchResult } from "@/lib/types/api"

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  editedAt?: string;
  searchResults?: DocumentSearchResult[];
}

interface Conversation {
  id: string;
  title: string;
  updatedAt: string;
  messageCount?: number;
  messages?: Message[];
}

interface DocumentDetails {
  id: string;
  fileName: string;
  title: string | null;
  year: string | null;
  region: string | null;
  clientCategories: string[];
  studyTypes: string[];
  researchMethodologies: string[];
  consumerSegments: string[];
  miscTags: string[];
}

interface ChatPaneProps {
  conversation: Conversation | null;
  onSend?: (content: string | null, aiResponse?: string | null, searchResults?: DocumentSearchResult[]) => Promise<void>;
  onEditMessage?: (messageId: string, newContent: string) => void;
  onResendMessage?: (messageId: string) => void;
  isThinking?: boolean;
  onPauseThinking?: () => void;
  setIsThinking?: (thinking: boolean) => void;
  setThinkingConvId?: (id: string | null) => void;
  conversationId?: string | null;
  documentFilters?: string[];
  onDocumentFiltersChange?: (filters: string[]) => void;
  onClearFilters?: () => void;
}

export interface ChatPaneHandle {
  insertTemplate: (templateContent: string) => void;
}

function ThinkingMessage({ onPause }: { onPause?: () => void }) {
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

const ChatPane = forwardRef<ChatPaneHandle, ChatPaneProps>(function ChatPane(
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
    onDocumentFiltersChange,
    onClearFilters
  },
  ref,
) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState(false)
  const [metadataFilters, setMetadataFilters] = useState<Record<string, string | string[]>>({})
  const [sqlMode, setSqlMode] = useState(false)
  const composerRef = useRef<ComposerHandle>(null)
  
  const searchDocuments = useSearchDocuments()
  const { data: documentsData } = useGetAllDocuments()
  
  // Get document details for display
  const getDocumentDetails = (docId: string): DocumentDetails | null => {
    const doc = documentsData?.documents?.find((d: { id: string }) => d.id === docId)
    if (!doc) return null
    return {
      id: doc.id,
      fileName: doc.file_name,
      title: doc.anonymized_title,
      year: doc.year_of_study,
      region: doc.study_region,
      clientCategories: doc.client_categories || [],
      studyTypes: doc.study_types || [],
      researchMethodologies: doc.research_methodologies || [],
      consumerSegments: doc.consumer_segments || [],
      miscTags: doc.miscellaneous_tags || []
    }
  }

  useImperativeHandle(
    ref,
    () => ({
      insertTemplate: (templateContent: string) => {
        composerRef.current?.insertTemplate(templateContent)
      },
    }),
    [],
  )

  if (!conversation) return null

  const messages = Array.isArray(conversation.messages) ? conversation.messages : []
  const count = messages.length || conversation.messageCount || 0

  function startEdit(m: Message) {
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


        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="mb-4 grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-zinc-800 dark:to-zinc-700">
              <svg className="h-8 w-8 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </div>
            <h3 className="mb-2 text-lg font-medium text-zinc-900 dark:text-zinc-100">Start a conversation</h3>
            <p className="text-center text-sm text-zinc-500 dark:text-zinc-400 max-w-md mb-6">
              Say hello to begin chatting with your AI assistant. Ask questions, get help, or explore what's possible.
            </p>
            
            {documentFilters && documentFilters.length > 0 && (
              <div className="w-full max-w-2xl mt-4">
                <Accordion type="single" collapsible className="rounded-lg border border-border bg-muted/30 overflow-hidden">
                  <AccordionItem value="filters" className="border-0">
                    <AccordionTrigger className="px-4 hover:no-underline hover:bg-accent">
                      <div className="flex items-center gap-2 flex-1">
                        <Filter className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm text-foreground">
                          Filtering by {documentFilters.length} document{documentFilters.length !== 1 ? 's' : ''}
                        </span>
                        {onClearFilters && (
                          <div
                            onClick={(e) => {
                              e.stopPropagation()
                              onClearFilters()
                            }}
                            className="ml-auto h-6 px-2 text-xs rounded-md hover:bg-accent text-foreground transition-colors cursor-pointer flex items-center"
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.stopPropagation()
                                e.preventDefault()
                                onClearFilters()
                              }
                            }}
                          >
                            Clear filters
                          </div>
                        )}
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="px-4 pb-4">
                      <div className="space-y-2 pt-2">
                        {documentFilters.map((docId) => {
                          const doc = getDocumentDetails(docId)
                          if (!doc) return null
                          
                          return (
                            <div
                              key={docId}
                              className="p-3 rounded-md border border-border bg-card hover:border-ring transition-colors"
                            >
                              <div className="flex items-start gap-3">
                                <FileText className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                                <div className="flex-1 min-w-0 space-y-2 break-words">
                                  <div>
                                    <h4 className="font-medium text-sm text-foreground break-words line-clamp-2">
                                      {doc.title || doc.fileName}
                                    </h4>
                                    {doc.title && doc.fileName !== doc.title && (
                                      <p className="text-xs text-muted-foreground break-all mt-0.5 line-clamp-1">
                                        {doc.fileName}
                                      </p>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                    {doc.year && (
                                      <span className="flex items-center gap-1">
                                        <span className="font-medium">Year:</span>
                                        <span>{doc.year}</span>
                                      </span>
                                    )}
                                    {doc.region && (
                                      <span className="flex items-center gap-1">
                                        <span className="font-medium">Region:</span>
                                        <span>{doc.region}</span>
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {doc.clientCategories.length > 0 &&
                                      doc.clientCategories.slice(0, 3).map((cat, idx) => (
                                        <Badge key={idx} variant="secondary" className="text-[10px] px-1.5 py-0 whitespace-normal break-words">
                                          {cat}
                                        </Badge>
                                      ))}
                                    {doc.studyTypes.length > 0 &&
                                      doc.studyTypes.slice(0, 3).map((type, idx) => (
                                        <Badge key={idx} variant="outline" className="text-[10px] px-1.5 py-0 whitespace-normal break-words">
                                          {type}
                                        </Badge>
                                      ))}
                                  </div>
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </div>
            )}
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
        documentFilters={documentFilters}
        onDocumentFiltersChange={onDocumentFiltersChange}
        onSend={async (text) => {
          if (!text.trim()) return
          setBusy(true)
          
          // OPTIMISTIC UI: Add user message immediately
          await onSend?.(text, null, [])
          
          setIsThinking?.(true)
          setThinkingConvId?.(conversationId || null)
          
          try {
            // Search documents and get AI response with metadata filters and document filters
            const result = await searchDocuments.mutateAsync({
              query: text,
              limit: 10,
              ...metadataFilters,
              document_ids: documentFilters.length > 0 ? documentFilters : undefined,
              force_sql_mode: sqlMode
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
            setIsThinking?.(false)
            setThinkingConvId?.(null)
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

