"use client"

import React, { useEffect, useMemo, useRef, useState, useCallback } from "react"
import { Calendar, LayoutGrid, MoreHorizontal } from "lucide-react"
import Sidebar from "./Sidebar"
import Header from "./Header"
import ChatPane, { ChatPaneHandle } from "./ChatPane"
import GhostIconButton from "./GhostIconButton"
import { INITIAL_CONVERSATIONS, INITIAL_TEMPLATES, INITIAL_FOLDERS, Conversation, Template } from "./mockData"
import { DocumentSearchResult } from "@/lib/types/api"

export default function AIAssistantUI() {


  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [collapsed, setCollapsed] = useState<{
    pinned: boolean;
    recent: boolean;
    folders: boolean;
    templates: boolean;
  }>({ pinned: true, recent: false, folders: true, templates: true })
  
  // Load collapsed state from localStorage after mount (client-side only)
  useEffect(() => {
    try {
      const raw = localStorage.getItem("sidebar-collapsed")
      if (raw) {
        setCollapsed(JSON.parse(raw))
      }
    } catch { }
  }, [])
  
  useEffect(() => {
    try {
      localStorage.setItem("sidebar-collapsed", JSON.stringify(collapsed))
    } catch { }
  }, [collapsed])

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  // Load sidebarCollapsed state from localStorage after mount (client-side only)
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

  const [conversations, setConversations] = useState<Conversation[]>(INITIAL_CONVERSATIONS)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [templates, setTemplates] = useState<Template[]>(INITIAL_TEMPLATES)
  const [folders, setFolders] = useState(INITIAL_FOLDERS)

  const [query, setQuery] = useState("")
  const searchRef = useRef<HTMLInputElement>(null)

  const [isThinking, setIsThinking] = useState(false)
  const [thinkingConvId, setThinkingConvId] = useState<string | null>(null)
  
  // Document filters state
  const [documentFilters, setDocumentFilters] = useState<string[]>([])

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
  }, [sidebarOpen, conversations])

  useEffect(() => {
    if (!selectedId && conversations.length > 0) {
      createNewChat()
    }
  }, [])

  const filtered = useMemo(() => {
    if (!query.trim()) return conversations
    const q = query.toLowerCase()
    return conversations.filter((c) => c.title.toLowerCase().includes(q) || c.preview.toLowerCase().includes(q))
  }, [conversations, query])

  const pinned = filtered.filter((c) => c.pinned).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))

  const recent = filtered
    .filter((c) => !c.pinned)
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
    .slice(0, 10)



  const togglePin = useCallback((id: string) => {
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)))
  }, [])

  const createNewChat = useCallback(() => {
    const id = Math.random().toString(36).slice(2)
    const item: Conversation = {
      id,
      title: "New Chat",
      updatedAt: new Date().toISOString(),
      messageCount: 0,
      preview: "Say hello to start...",
      pinned: false,
      folder: "Work Projects",
      messages: [], 
    }
    setConversations((prev) => [item, ...prev])
    setSelectedId(id)
    setSidebarOpen(false)
  }, [])



  const sendMessage = useCallback((convId: string, content: string | null, aiResponse: string | null, searchResults?: DocumentSearchResult[]) => {
    const now = new Date().toISOString()

    if (content && content.trim()) {
      const userMsg = { 
        id: Math.random().toString(36).slice(2), 
        role: "user" as const, 
        content, 
        createdAt: now 
      }

      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== convId) return c
          const msgs = [...(c.messages || []), userMsg]
          return {
            ...c,
            messages: msgs,
            updatedAt: now,
            messageCount: msgs.length,
            preview: content.slice(0, 80),
          }
        }),
      )
    }
    if (aiResponse) {
      const asstMsg = {
        id: Math.random().toString(36).slice(2),
        role: "assistant" as const,
        content: aiResponse,
        createdAt: new Date().toISOString(),
        searchResults: searchResults || [],
      }

      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== convId) return c
          const msgs = [...(c.messages || []), asstMsg]
          return {
            ...c,
            messages: msgs,
            updatedAt: new Date().toISOString(),
            messageCount: msgs.length,
            preview: asstMsg.content.slice(0, 80),
          }
        }),
      )
    }
  }, [])

  const editMessage = useCallback((convId: string, messageId: string, newContent: string) => {
    const now = new Date().toISOString()
    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== convId) return c
        const msgs = (c.messages || []).map((m) =>
          m.id === messageId ? { ...m, content: newContent, editedAt: now } : m,
        )
        return {
          ...c,
          messages: msgs,
          preview: msgs[msgs.length - 1]?.content?.slice(0, 80) || c.preview,
        }
      }),
    )
  }, [])

  const resendMessage = useCallback((convId: string, messageId: string) => {
    setConversations((prev) => {
      const conv = prev.find((c) => c.id === convId)
      const msg = conv?.messages?.find((m) => m.id === messageId)
      if (!msg) return prev

      // Re-send the message by triggering a new send
      sendMessage(convId, msg.content, null)
      return prev
    })
  }, [sendMessage])

  const pauseThinking = useCallback(() => {
    setIsThinking(false)
    setThinkingConvId(null)
  }, [])

  const handleUseTemplate = useCallback((template: Template) => {
    if (composerRef.current) {
      composerRef.current.insertTemplate(template.content)
    }
  }, [])

  const composerRef = useRef<ChatPaneHandle>(null)

  const selected = useMemo(() =>
    conversations.find((c) => c.id === selectedId) || null,
    [conversations, selectedId]
  )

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

          collapsed={collapsed}
          setCollapsed={setCollapsed}
          sidebarCollapsed={sidebarCollapsed}
          setSidebarCollapsed={setSidebarCollapsed}
          conversations={conversations}
          pinned={pinned}
          recent={recent}

          selectedId={selectedId}
          onSelect={(id) => setSelectedId(id)}
          togglePin={togglePin}
          query={query}
          setQuery={setQuery}
          searchRef={searchRef}
          createNewChat={createNewChat}
          templates={templates}
          setTemplates={setTemplates}
          onUseTemplate={handleUseTemplate}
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
            ref={composerRef}
            conversation={selected}
            onSend={async (content, aiResponse, searchResults) => {
              if (selected) {
                await Promise.resolve(sendMessage(selected.id, content || null, aiResponse || null, searchResults))
              }
            }}
            onEditMessage={(messageId, newContent) => selected && editMessage(selected.id, messageId, newContent)}
            onResendMessage={(messageId) => selected && resendMessage(selected.id, messageId)}
            isThinking={isThinking && thinkingConvId === selected?.id}
            onPauseThinking={pauseThinking}
            setIsThinking={setIsThinking}
            setThinkingConvId={setThinkingConvId}
            conversationId={selected?.id}
            documentFilters={documentFilters}
            onDocumentFiltersChange={setDocumentFilters}
            onClearFilters={() => setDocumentFilters([])}
          />
        </main>
      </div>
    </div>
  )
}

