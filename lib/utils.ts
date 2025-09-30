import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Simple sleep helper useful in hooks/UI
export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
