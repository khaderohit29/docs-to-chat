"use client"

import { forwardRef, useEffect, useRef } from "react"
import { motion } from "framer-motion"
import { Filter, FileText } from "lucide-react"
import Message from "./Message"
import Composer from "./Composer"
import { timeAgo } from "./utils"
import { MorphingText } from "./MorphingText"
import { useGetAllDocuments } from "@/lib/hooks/api"
import { Streamdown } from "streamdown"
import { Badge } from "@/components/ui/badge"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import type { ConversationWithMessages, DocumentSearchResult } from "@/lib/types/api"

type Conversation = ConversationWithMessages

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
  onSend?: (content: string) => Promise<void>;
  isThinking?: boolean;
  documentFilters?: string[];
  onDocumentFiltersChange?: (filters: string[]) => void;
  onClearFilters?: () => void;
  useFullContext?: boolean;
  onFullContextChange?: (enabled: boolean) => void;
}

function ThinkingMessage() {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.15, ease: "easeOut" }}
      className="flex items-center gap-3 justify-start w-full"
    >
      <motion.div 
        initial={{ scale: 0.8 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.15 }}
        className="grid h-7 w-7 place-items-center rounded-full bg-zinc-900 text-[10px] font-bold text-white dark:bg-white dark:text-zinc-900 shrink-0"
      >
        AI
      </motion.div>
      <motion.div
        initial={{ scale: 0.98 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.15 }}
        className="flex-1 min-w-0 flex items-center"
      >
        <MorphingText
          texts={["Thinking...", "Analyzing...", "Processing...", "Gathering information..."]}
          className="text-sm text-muted-foreground font-medium"
        />
      </motion.div>
    </motion.div>
  )
}

const ChatPane = forwardRef<HTMLDivElement, ChatPaneProps>(function ChatPane(
  { 
    conversation, 
    onSend, 
    isThinking, 
    documentFilters = [],
    onDocumentFiltersChange,
    onClearFilters,
    useFullContext = true,
    onFullContextChange
  },
  ref,
) {
  const { data: documentsData } = useGetAllDocuments()
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  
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

  const messages = conversation ? (Array.isArray(conversation.messages) ? conversation.messages : []) : []
  const count = messages.length

  // Auto-scroll to bottom when messages change or when thinking
  useEffect(() => {
    // Use requestAnimationFrame for smoother scroll performance
    const scrollToBottom = () => {
      if (messagesEndRef.current) {
        messagesEndRef.current.scrollIntoView({ behavior: "smooth", block: "end" })
      }
    }
    
    const timeoutId = setTimeout(() => {
      requestAnimationFrame(scrollToBottom)
    }, 50) // Small delay to ensure DOM has updated

    return () => clearTimeout(timeoutId)
  }, [messages.length, isThinking])

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col" ref={ref}>
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8" ref={scrollContainerRef}>
        <div className="mx-auto max-w-3xl space-y-5">
          {conversation && (
            <>
              <div className="mb-2 text-3xl font-serif tracking-tight sm:text-4xl md:text-5xl">
                <span className="block leading-[1.05] font-sans text-2xl">{conversation.title}</span>
              </div>
              <div className="mb-4 text-sm text-zinc-500 dark:text-zinc-400">
                Updated {timeAgo(conversation.updatedAt instanceof Date ? conversation.updatedAt.toISOString() : String(conversation.updatedAt))} · {count} messages
              </div>
            </>
          )}

        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="mb-4 grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-zinc-800 dark:to-zinc-700">
              <svg className="h-8 w-8 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </div>
            <h3 className="mb-2 text-lg font-medium text-zinc-900 dark:text-zinc-100">Start a conversation</h3>
            <p className="text-center text-sm text-zinc-500 dark:text-zinc-400 max-w-md mb-6">
              Say hello to begin chatting with your AI assistant. Ask questions, get help, or explore what&apos;s possible.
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
                <Message 
                  role={m.role as "user" | "assistant"} 
                  searchResults={m.searchResults as DocumentSearchResult[] | undefined}
                >
                  <Streamdown parseIncompleteMarkdown={true}>{m.content}</Streamdown>
                </Message>
              </div>
            ))}
            {isThinking && <ThinkingMessage />}
            {/* Invisible div to scroll to */}
            <div ref={messagesEndRef} />
          </>
        )}
        </div>
      </div>

      <Composer
        documentFilters={documentFilters}
        onDocumentFiltersChange={onDocumentFiltersChange}
        onSend={onSend}
        busy={isThinking || false}
        useFullContext={useFullContext}
        onFullContextChange={onFullContextChange}
      />
    </div>
  )
})

export default ChatPane
