"use client"

import React, { useEffect, useMemo, useRef, useState, useCallback } from "react"
import { Calendar, LayoutGrid, MoreHorizontal } from "lucide-react"
import Sidebar from "./Sidebar"
import Header from "./Header"
import ChatPane from "./ChatPane"
import GhostIconButton from "./GhostIconButton"
import {
  useConversations,
  useConversation,
  useCreateConversation,
  useDeleteConversation,
  useCreateMessage,
  useUpdateConversation,
  useSearchDocuments,
  type ConversationResponse,
  type Message,
} from "@/lib/hooks/api"
import type { ConversationWithMessages } from "@/lib/types/api"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

export default function AIAssistantUI() {
  const queryClient = useQueryClient()
  
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  useEffect(() => {
    try {
      const saved = localStorage.getItem("sidebar-collapsed-state")
      if (saved) {
        setSidebarCollapsed(JSON.parse(saved))
      }
    } catch { }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem("sidebar-collapsed-state", JSON.stringify(sidebarCollapsed))
    } catch { }
  }, [sidebarCollapsed])

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const searchRef = useRef<HTMLInputElement>(null)

  const [isThinking, setIsThinking] = useState(false)
  const [documentFilters, setDocumentFilters] = useState<string[]>([])
  const [useFullContext, setUseFullContext] = useState(true)

  // Fetch conversations - only show those with messages
  const { data: conversationsData } = useConversations()
  const allConversations = conversationsData?.conversations || []

  // Fetch selected conversation with messages
  const { data: conversationData } = useConversation(selectedId)
  const selectedConversation = conversationData?.conversation || null

  // Mutations
  const createConversation = useCreateConversation()
  const deleteConversation = useDeleteConversation()
  const createMessage = useCreateMessage()
  const updateConversation = useUpdateConversation()
  const searchDocuments = useSearchDocuments()
  
  // Helper function to generate title from user query
  const generateTitleFromQuery = useCallback((query: string): string => {
    const words = query.trim().split(/\s+/)
    const firstFewWords = words.slice(0, 6).join(' ')
    return firstFewWords.length > 50 ? firstFewWords.substring(0, 47) + '...' : firstFewWords || 'New Chat'
  }, [])

  const createNewChat = useCallback(() => {
    // Just set selectedId to null - conversation will be created when first message is sent
    setSelectedId(null)
    setSidebarOpen(false)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "n") {
        e.preventDefault()
        createNewChat()
      }
      if (!e.metaKey && !e.ctrlKey && e.key === "/") {
        const tag = document.activeElement?.tagName?.toLowerCase()
        if (tag !== "input" && tag !== "textarea") {
          e.preventDefault()
          searchRef.current?.focus()
        }
      }
      if (e.key === "Escape" && sidebarOpen) setSidebarOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [sidebarOpen, createNewChat])

  const filtered = useMemo(() => {
    if (!query.trim()) return allConversations
    const q = query.toLowerCase()
    return allConversations.filter((c) => c.title.toLowerCase().includes(q))
  }, [allConversations, query])

  const handleDeleteConversation = useCallback(async (id: string) => {
    try {
      // If deleting the selected conversation, clear selection
      if (id === selectedId) {
        const otherConversations = allConversations.filter((c: { id: string }) => c.id !== id)
        setSelectedId(otherConversations[0]?.id || null)
      }
      
      await deleteConversation.mutateAsync(id)
      toast.success("Conversation deleted")
    } catch (error) {
      toast.error("Failed to delete conversation")
      console.error("Error deleting conversation:", error)
    }
  }, [deleteConversation, selectedId, allConversations])

  const sendMessage = useCallback(async (content: string) => {
    if (!content.trim()) return

    let conversationId = selectedId
    const isNewConversation = !conversationId

    // Start thinking immediately for instant feedback
    setIsThinking(true)

    try {
      // If no conversation selected, create one with title from query
      if (!conversationId) {
        const title = generateTitleFromQuery(content)
        const result = await createConversation.mutateAsync({ title })
        conversationId = result.conversation.id
        setSelectedId(conversationId)
      }

      // Optimistically add user message to UI immediately
      const tempUserMessageId = `temp-user-${Date.now()}`
      const now = new Date()
      const optimisticUserMessage: Message = {
        id: tempUserMessageId,
        conversationId: conversationId!,
        role: "user",
        content,
        searchResults: [],
        createdAt: now,
        updatedAt: now,
      } as Message

      // Update cache optimistically for immediate UI feedback
      queryClient.setQueryData<ConversationResponse>(['conversations', conversationId], (old) => {
        if (!old) {
          // If conversation doesn't exist in cache yet, create it
          return {
            conversation: {
              id: conversationId!,
              title: generateTitleFromQuery(content),
              userId: '',
              createdAt: now,
              updatedAt: now,
              messages: [optimisticUserMessage]
            } as ConversationWithMessages
          }
        }
        return {
          conversation: {
            ...old.conversation,
            messages: [...(old.conversation.messages || []), optimisticUserMessage]
          }
        }
      })

      // Create user message in database (without triggering invalidation yet)
      const userMessageResponse = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          role: "user",
          content,
        }),
      })

      if (!userMessageResponse.ok) {
        throw new Error('Failed to create user message')
      }

      const userData = await userMessageResponse.json()
      
      // Update the optimistic message with the real one from server
      // This synchronously updates the cache, ensuring it's immediately available
      queryClient.setQueryData<ConversationResponse>(['conversations', conversationId], (old) => {
        if (!old) return old
        return {
          conversation: {
            ...old.conversation,
            messages: (old.conversation.messages || []).map((msg: Message) => 
              msg.id === tempUserMessageId ? userData.message : msg
            )
          }
        }
      })

      // Update conversation title if this is a new conversation
      if (isNewConversation) {
        const title = generateTitleFromQuery(content)
        await updateConversation.mutateAsync({
          conversationId: conversationId!,
          title,
        })
      }

      // Prepare conversation history from the updated cache
      // Since setQueryData is synchronous, the cache is immediately updated
      // We read directly from cache which now contains the latest message
      const cachedData = queryClient.getQueryData<ConversationResponse>(['conversations', conversationId])
      const messages = cachedData?.conversation?.messages || []
      
      // Get previous messages only (exclude the current message we just sent)
      // This ensures conversation history doesn't include the message being processed
      const previousMessages = messages
        .filter((msg: Message) => msg.id !== userData.message.id)
        .map((msg: Message) => ({
          role: msg.role as 'user' | 'assistant',
          content: msg.content,
        }))

      // Search documents and get AI response with conversation history
      const result = await searchDocuments.mutateAsync({
        query: content,
        limit: 10,
        conversation_id: conversationId || undefined,
        conversation_history: previousMessages.length > 0 ? previousMessages : undefined,
        document_ids: documentFilters.length > 0 ? documentFilters : undefined,
        use_full_context: useFullContext,
      })

      // Add optimistic assistant message immediately
      // Hide sources for full_context and conversation_only queries
      const shouldShowSources = result.query_type === 'vector'
      const tempAssistantMessageId = `temp-assistant-${Date.now()}`
      const assistantNow = new Date()
      const optimisticAssistantMessage: Message = {
        id: tempAssistantMessageId,
        conversationId: conversationId!,
        role: "assistant",
        content: result.ai_response || "I couldn't find relevant information for your query.",
        searchResults: shouldShowSources ? (result.results || []) : [],
        createdAt: assistantNow,
        updatedAt: assistantNow,
      } as Message & { queryType?: string }

      queryClient.setQueryData<ConversationResponse>(['conversations', conversationId], (old) => {
        if (!old) return old
        const normalizedMessages = (old.conversation.messages || []).map((msg: Message) => ({
          ...msg,
          createdAt: msg.createdAt instanceof Date ? msg.createdAt : new Date(msg.createdAt),
          updatedAt: msg.updatedAt instanceof Date ? msg.updatedAt : new Date(msg.updatedAt),
        })) as Message[]
        return {
          conversation: {
            ...old.conversation,
            messages: [...normalizedMessages, optimisticAssistantMessage as Message]
          }
        }
      })

      // Stop thinking as soon as we have the response
      setIsThinking(false)

      // Create assistant message in database
      const assistantMessageResponse = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          role: "assistant",
          content: result.ai_response || "I couldn't find relevant information for your query.",
          searchResults: shouldShowSources ? (result.results || []) : [],
          queryType: result.query_type,
        }),
      })

      if (!assistantMessageResponse.ok) {
        throw new Error('Failed to create assistant message')
      }

      const assistantData = await assistantMessageResponse.json()

      // Replace optimistic assistant message with real one
      queryClient.setQueryData<ConversationResponse>(['conversations', conversationId], (old) => {
        if (!old) return old
        return {
          conversation: {
            ...old.conversation,
            messages: (old.conversation.messages || []).map((msg: Message) => 
              msg.id === tempAssistantMessageId ? assistantData.message : msg
            )
          }
        }
      })

      // Finally, invalidate to sync with server (but UI already updated)
      queryClient.invalidateQueries({ queryKey: ['conversations'] })
      queryClient.invalidateQueries({ queryKey: ['conversations', conversationId] })
    } catch (error) {
      toast.error("Failed to send message")
      console.error("Error sending message:", error)
      
      // Rollback optimistic update on error
      if (conversationId) {
        queryClient.invalidateQueries({ queryKey: ['conversations', conversationId] })
      }
      queryClient.invalidateQueries({ queryKey: ['conversations'] })
      setIsThinking(false)
    }
  }, [selectedId, selectedConversation, createConversation, updateConversation, searchDocuments, documentFilters, useFullContext, queryClient, generateTitleFromQuery])

  return (
    <div className="h-screen w-full bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <div className="md:hidden sticky top-0 z-40 flex items-center gap-2 border-b border-zinc-200/60 bg-white/80 px-3 py-2 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/70">
        <div className="ml-1 flex items-center gap-2 text-sm font-semibold tracking-tight">
          Quantum
        </div>
        <div className="ml-auto flex items-center gap-2">
          <GhostIconButton label="Schedule">
            <Calendar className="h-4 w-4" />
          </GhostIconButton>
          <GhostIconButton label="Apps">
            <LayoutGrid className="h-4 w-4" />
          </GhostIconButton>
          <GhostIconButton label="More">
            <MoreHorizontal className="h-4 w-4" />
          </GhostIconButton>
        </div>
      </div>

      <div className="mx-auto flex h-[calc(100vh-0px)] max-w-full">
        <Sidebar
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          sidebarCollapsed={sidebarCollapsed}
          setSidebarCollapsed={setSidebarCollapsed}
          conversations={filtered}
          selectedId={selectedId}
          onSelect={(id) => setSelectedId(id)}
          onDeleteConversation={handleDeleteConversation}
          query={query}
          setQuery={setQuery}
          searchRef={searchRef}
          createNewChat={createNewChat}
        />

        <main className="relative flex min-w-0 flex-1 flex-col">
          <Header 
            createNewChat={createNewChat} 
            sidebarCollapsed={sidebarCollapsed} 
            setSidebarOpen={setSidebarOpen}
            onFilterChange={setDocumentFilters}
            currentFilters={documentFilters}
            onClearFilters={() => setDocumentFilters([])}
          />
          <ChatPane
            conversation={selectedConversation}
            onSend={sendMessage}
            isThinking={isThinking}
            documentFilters={documentFilters}
            onDocumentFiltersChange={setDocumentFilters}
            onClearFilters={() => setDocumentFilters([])}
            useFullContext={useFullContext}
            onFullContextChange={setUseFullContext}
          />
        </main>
      </div>
    </div>
  )
}
