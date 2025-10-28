"use client"

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'
import { ThemeProvider } from '@/components/theme/theme-provider'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'

export default function Providers({ children }: { children: React.ReactNode }) {
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          staleTime: 60 * 1000, 
          refetchOnWindowFocus: false,
        },
        mutations: {
          retry: 1,
        }
      }
    })
  return (
    <QueryClientProvider client={queryClient}>
        <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
        {children}
        <ReactQueryDevtools />
      </ThemeProvider>
    </QueryClientProvider>
  )
}