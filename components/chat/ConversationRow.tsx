import React, { useState } from "react";
import { Trash2, FileText } from "lucide-react";
import { cls, timeAgo } from "./utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { ConversationWithMessages } from "@/lib/types/api";

type Conversation = ConversationWithMessages;

interface ConversationRowProps {
  data: Conversation;
  active: boolean;
  onSelect: () => void;
  onDelete: () => void;
  showMeta?: boolean;
}

export default function ConversationRow({ data, active, onSelect, onDelete, showMeta }: ConversationRowProps) {
  const [open, setOpen] = useState(false);
  const count = Array.isArray(data.messages) ? data.messages.length : data.messageCount;
  
  // Check if conversation has search results
  const hasSearchResults = Array.isArray(data.messages) && 
    data.messages.some(m => m.role === 'assistant' && m.searchResults && Array.isArray(m.searchResults) && m.searchResults.length > 0);
  
  const handleDelete = () => {
    onDelete();
    setOpen(false);
  };
  
  return (
    <div className="group relative">
      <button
        onClick={onSelect}
        className={cls(
          "-mx-1 flex w-[calc(100%+8px)] items-center gap-2 rounded-lg px-2 py-2 text-left",
          active
            ? "bg-zinc-100 text-zinc-900 dark:bg-zinc-800/60 dark:text-zinc-100"
            : "hover:bg-zinc-100 dark:hover:bg-zinc-800"
        )}
        title={data.title}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-medium tracking-tight">{data.title}</span>
            {hasSearchResults && (
              <FileText className="h-3 w-3 shrink-0 text-blue-500 dark:text-blue-400" />
            )}
            <span className="shrink-0 text-[11px] text-zinc-500 dark:text-zinc-400">
              {timeAgo(data.updatedAt)}
            </span>
          </div>
          {showMeta && (
            <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              {count} messages
            </div>
          )}
        </div>
        <AlertDialog open={open} onOpenChange={setOpen}>
          <AlertDialogTrigger asChild>
            <div
              onClick={(e) => {
                e.stopPropagation();
              }}
              title="Delete conversation"
              className="rounded-md p-1 text-zinc-500 opacity-0 transition group-hover:opacity-100 hover:bg-red-100 hover:text-red-600 dark:text-zinc-300 dark:hover:bg-red-900/30 dark:hover:text-red-400 cursor-pointer"
              aria-label="Delete conversation"
            >
              <Trash2 className="h-4 w-4" />
            </div>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete conversation?</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete &quot;{data.title}&quot;? This action cannot be undone and all messages in this conversation will be permanently deleted.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="cursor-pointer">Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                className="bg-destructive hover:bg-destructive/90 focus:ring-destructive/20 dark:bg-destructive/60 dark:hover:bg-destructive/70 text-white cursor-pointer"
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </button>
    </div>
  );
}
