"use client"

import React from 'react'
import { Badge } from '@/components/ui/badge'
import { X } from 'lucide-react'

interface SearchFiltersProps {
  clientCategories?: string[]
  studyTypes?: string[]
  yearOfStudy?: string | number
  onRemoveCategory?: (category: string) => void
  onRemoveStudyType?: (type: string) => void
  onRemoveYear?: () => void
}

/**
 * SearchFilters Component
 * 
 * Optional component to display and manage active search filters
 * Can be integrated into the chat UI to show which filters are applied
 */
export function SearchFilters({
  clientCategories = [],
  studyTypes = [],
  yearOfStudy,
  onRemoveCategory,
  onRemoveStudyType,
  onRemoveYear,
}: SearchFiltersProps) {
  const hasFilters = clientCategories.length > 0 || studyTypes.length > 0 || yearOfStudy

  if (!hasFilters) {
    return null
  }

  return (
    <div className="flex flex-wrap gap-2 p-2 border-b border-zinc-200 dark:border-zinc-800">
      <span className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center">
        Active filters:
      </span>
      
      {clientCategories.map((category) => (
        <Badge
          key={category}
          variant="secondary"
          className="flex items-center gap-1 text-xs"
        >
          {category}
          {onRemoveCategory && (
            <button
              onClick={() => onRemoveCategory(category)}
              className="ml-1 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-full p-0.5"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </Badge>
      ))}

      {studyTypes.map((type) => (
        <Badge
          key={type}
          variant="secondary"
          className="flex items-center gap-1 text-xs"
        >
          {type}
          {onRemoveStudyType && (
            <button
              onClick={() => onRemoveStudyType(type)}
              className="ml-1 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-full p-0.5"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </Badge>
      ))}

      {yearOfStudy && (
        <Badge
          variant="secondary"
          className="flex items-center gap-1 text-xs"
        >
          Year: {yearOfStudy}
          {onRemoveYear && (
            <button
              onClick={onRemoveYear}
              className="ml-1 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-full p-0.5"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </Badge>
      )}
    </div>
  )
}

