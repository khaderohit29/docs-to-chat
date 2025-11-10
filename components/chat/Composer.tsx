"use client"

import { useRef, useState, forwardRef, useImperativeHandle, useEffect } from "react"
import { Send, Loader2, Plus, Mic, BarChart3, Filter, MicOff } from "lucide-react"
import ComposerActionsPopover from "./ComposerActionsPopover"
import FilterDialog from "./FilterDialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cls } from "./utils"
import { toast } from "sonner"

// Type definitions for Web Speech API
interface SpeechRecognition extends EventTarget {
  continuous: boolean
  interimResults: boolean
  lang: string
  start(): void
  stop(): void
  abort(): void
  onresult: ((event: SpeechRecognitionEvent) => void) | null
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null
  onend: (() => void) | null
}

interface SpeechRecognitionEvent extends Event {
  resultIndex: number
  results: SpeechRecognitionResultList
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string
  message: string
}

interface SpeechRecognitionResultList {
  length: number
  item(index: number): SpeechRecognitionResult
  [index: number]: SpeechRecognitionResult
}

interface SpeechRecognitionResult {
  length: number
  item(index: number): SpeechRecognitionAlternative
  [index: number]: SpeechRecognitionAlternative
  isFinal: boolean
}

interface SpeechRecognitionAlternative {
  transcript: string
  confidence: number
}

declare global {
  interface Window {
    SpeechRecognition: {
      new (): SpeechRecognition
    }
    webkitSpeechRecognition: {
      new (): SpeechRecognition
    }
  }
}

interface ComposerProps {
  onSend?: (text: string) => Promise<void>;
  busy?: boolean;
  extraContent?: React.ReactNode;
  filters?: Record<string, string | string[]>;
  onFiltersChange?: (filters: Record<string, string | string[]>) => void;
  sqlMode?: boolean;
  onSqlModeChange?: () => void;
  documentFilters?: string[];
  onDocumentFiltersChange?: (filters: string[]) => void;
}

export interface ComposerHandle {
  insertTemplate: (templateContent: string) => void;
  focus: () => void;
}

const Composer = forwardRef<ComposerHandle, ComposerProps>(function Composer({ 
  onSend, 
  busy, 
  extraContent, 
  filters = {}, 
  onFiltersChange, 
  sqlMode = false, 
  onSqlModeChange, 
  documentFilters = [],
  onDocumentFiltersChange
}, ref) {
  const [value, setValue] = useState("")
  const [sending, setSending] = useState(false)
  const [isFocused, setIsFocused] = useState(false)
  const [lineCount, setLineCount] = useState(1)
  const [isFilterDialogOpen, setIsFilterDialogOpen] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [isSpeechSupported, setIsSpeechSupported] = useState(false)
  const recognitionRef = useRef<SpeechRecognition | null>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // Check for speech recognition support
  useEffect(() => {
    if (typeof window !== "undefined") {
      const SpeechRecognition = 
        window.SpeechRecognition || 
        window.webkitSpeechRecognition
      
      if (SpeechRecognition) {
        setIsSpeechSupported(true)
        const recognition = new SpeechRecognition()
        recognition.continuous = true
        recognition.interimResults = true
        recognition.lang = "en-US"

        recognition.onresult = (event: SpeechRecognitionEvent) => {
          let interimTranscript = ""
          let finalTranscript = ""

          for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript
            if (event.results[i].isFinal) {
              finalTranscript += transcript + " "
            } else {
              interimTranscript += transcript
            }
          }

          if (finalTranscript) {
            setValue((prev) => {
              const newValue = prev ? `${prev}${finalTranscript}` : finalTranscript.trim()
              return newValue
            })
          } else if (interimTranscript) {
            // Show interim results in real-time (optional - you can remove this if you prefer)
            // For now, we'll only add final results
          }
        }

        recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
          console.error("Speech recognition error:", event.error)
          setIsRecording(false)
          if (event.error === "not-allowed") {
            toast.error("Microphone permission denied. Please enable microphone access in your browser settings.")
          } else {
            toast.error(`Speech recognition error: ${event.error}`)
          }
        }

        recognition.onend = () => {
          setIsRecording(false)
        }

        recognitionRef.current = recognition
      }
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop()
      }
    }
  }, [])

  useEffect(() => {
    if (inputRef.current) {
      const textarea = inputRef.current
      const lineHeight = 20 // Approximate line height in pixels
      const minHeight = 40

      // Reset height to calculate scroll height
      textarea.style.height = "auto"
      const scrollHeight = textarea.scrollHeight
      const calculatedLines = Math.max(1, Math.floor((scrollHeight - 16) / lineHeight)) // 16px for padding

      setLineCount(calculatedLines)

      if (calculatedLines <= 12) {
        // Auto-expand for 1-12 lines
        textarea.style.height = `${Math.max(minHeight, scrollHeight)}px`
        textarea.style.overflowY = "hidden"
      } else {
        // Fixed height with scroll for 12+ lines
        textarea.style.height = `${minHeight + 11 * lineHeight}px` // 12 lines total
        textarea.style.overflowY = "auto"
      }
    }
  }, [value])

  useImperativeHandle(
    ref,
    () => ({
      insertTemplate: (templateContent: string) => {
        setValue((prev) => {
          const newValue = prev ? `${prev}\n\n${templateContent}` : templateContent
          setTimeout(() => {
            inputRef.current?.focus()
            const length = newValue.length
            inputRef.current?.setSelectionRange(length, length)
          }, 0)
          return newValue
        })
      },
      focus: () => {
        inputRef.current?.focus()
      },
    }),
    [],
  )

  async function handleSend() {
    if (!value.trim() || sending) return
    
    // Stop recording if active
    if (isRecording && recognitionRef.current) {
      recognitionRef.current.stop()
      setIsRecording(false)
    }
    
    const messageToSend = value
    setSending(true)
    setValue("") // Clear immediately after capturing the value
    try {
      await onSend?.(messageToSend)
      inputRef.current?.focus()
    } finally {
      setSending(false)
    }
  }

  function handleMicrophoneToggle() {
    if (!isSpeechSupported || !recognitionRef.current) {
      toast.error("Speech recognition is not supported in your browser. Please use Chrome or Edge.")
      return
    }

    if (isRecording) {
      // Stop recording
      recognitionRef.current.stop()
      setIsRecording(false)
    } else {
      // Start recording
      try {
        recognitionRef.current.start()
        setIsRecording(true)
        inputRef.current?.focus()
      } catch (error) {
        console.error("Failed to start speech recognition:", error)
        setIsRecording(false)
      }
    }
  }

  const hasContent = value.length > 0

  return (
    <div className="border-t border-zinc-200/60 p-4 dark:border-zinc-800">
      <div className="mx-auto max-w-3xl">
        {extraContent}
      </div>
      
      <div
        className={cls(
          "mx-auto flex flex-col rounded-2xl border bg-white shadow-sm dark:bg-zinc-950 transition-all duration-200",
          "max-w-3xl border-zinc-300 dark:border-zinc-700 p-3",
        )}
      >
        <div className="flex-1 relative">
          <textarea
            ref={inputRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder="How can I help you today?"
            rows={1}
            className={cls(
              "w-full resize-none bg-transparent text-sm outline-none placeholder:text-zinc-400 transition-all duration-200",
              "px-0 py-2 min-h-[40px] text-left",
            )}
            style={{
              height: "auto",
              overflowY: lineCount > 12 ? "auto" : "hidden",
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
                handleSend()
              }
            }}
          />
        </div>

        <div className="flex items-center justify-between mt-2">
          <ComposerActionsPopover>
            <button
              className="inline-flex shrink-0 items-center justify-center rounded-full p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-300 transition-colors"
              title="Add attachment"
            >
              <Plus className="h-4 w-4" />
            </button>
          </ComposerActionsPopover>

          <div className="flex items-center gap-1 shrink-0">
            {/* Filters Button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={() => setIsFilterDialogOpen(true)}
                  className={cls(
                    "inline-flex items-center justify-center rounded-full p-2 transition-colors",
                    documentFilters && documentFilters.length > 0
                      ? "bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100" 
                      : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
                  )}
                >
                  <Filter className="h-4 w-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Filters</p>
              </TooltipContent>
            </Tooltip>

            {/* Statistics Mode Button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={onSqlModeChange}
                  className={cls(
                    "inline-flex items-center justify-center rounded-full p-2 transition-colors",
                    sqlMode 
                      ? "bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100" 
                      : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
                  )}
                >
                  <BarChart3 className="h-4 w-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent>
                <p>{sqlMode ? "Statistics Mode" : "Statistics"}</p>
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={handleMicrophoneToggle}
                  disabled={!isSpeechSupported}
                  className={cls(
                    "inline-flex items-center justify-center rounded-full p-2 transition-colors",
                    isRecording
                      ? "bg-red-500 text-white hover:bg-red-600 animate-pulse" 
                      : isSpeechSupported
                      ? "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
                      : "text-zinc-300 dark:text-zinc-600 cursor-not-allowed opacity-50"
                  )}
                  title={isRecording ? "Stop recording" : isSpeechSupported ? "Start voice input" : "Voice input not supported"}
                >
                  {isRecording ? (
                    <MicOff className="h-4 w-4" />
                  ) : (
                    <Mic className="h-4 w-4" />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent>
                <p>{isRecording ? "Stop recording" : isSpeechSupported ? "Start voice input" : "Voice input not supported"}</p>
              </TooltipContent>
            </Tooltip>
            <button
              onClick={handleSend}
              disabled={sending || busy || !value.trim()}
              className={cls(
                "inline-flex shrink-0 items-center gap-2 rounded-full bg-zinc-900 p-2 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:bg-white dark:text-zinc-900",
                (sending || busy || !value.trim()) && "opacity-50 cursor-not-allowed",
              )}
            >
              {sending || busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Filter Dialog */}
      <FilterDialog
        open={isFilterDialogOpen}
        onOpenChange={setIsFilterDialogOpen}
        onApplyFilters={onDocumentFiltersChange || (() => {})}
        currentFilters={documentFilters}
      />

      <div className="mx-auto mt-2 max-w-3xl px-1 text-[11px] text-zinc-500 dark:text-zinc-400">
        {documentFilters && documentFilters.length > 0 ? (
          <div className="flex items-center gap-2">
            <span>Filtering by</span>
            <Badge variant="secondary" className="text-[11px] px-2 py-0.5 font-semibold">
              {documentFilters.length} document{documentFilters.length !== 1 ? 's' : ''}
            </Badge>
          </div>
        ) : (
          <>
            Press{" "}
            <kbd className="rounded border border-zinc-300 bg-zinc-50 px-1 dark:border-zinc-600 dark:bg-zinc-800">
              Enter
            </kbd>{" "}
            to send ·{" "}
            <kbd className="rounded border border-zinc-300 bg-zinc-50 px-1 dark:border-zinc-600 dark:bg-zinc-800">
              Shift
            </kbd>
            +
            <kbd className="rounded border border-zinc-300 bg-zinc-50 px-1 dark:border-zinc-600 dark:bg-zinc-800">
              Enter
            </kbd>{" "}
            for newline
          </>
        )}
      </div>
    </div>
  )
})

export default Composer

