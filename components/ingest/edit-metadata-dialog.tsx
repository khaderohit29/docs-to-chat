"use client"

import React, { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Settings, Plus, Trash2, Check, X, Edit2, Loader2 } from "lucide-react"
import {
  useMetadataOptions,
  useCreateMetadataOption,
  useDeleteMetadataOption,
  type MetadataOption,
} from "@/lib/hooks"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { getApiUrl } from "@/lib/api-config"
import { authorizedFetch } from "@/lib/authorized-fetch"
import { queryKeys } from "@/lib/hooks/api"
import { handleApiResponse } from "@/lib/utils/api-helpers"
import type { UpdateMetadataOptionRequest, MetadataOptionResponse, MetadataOptionsResponse } from "@/lib/types/api"
import { toast } from "sonner"

const categoryLabels = {
  client_category: "Client Categories",
  consumer_segment: "Consumer Segments",
  methodology: "Research Methodologies",
  study_type: "Study Types",
  misc_tag: "Miscellaneous Tags",
  study_regions: "Study Regions",
}

interface MetadataOptions {
  client_category?: MetadataOption[]
  consumer_segment?: MetadataOption[]
  methodology?: MetadataOption[]
  study_type?: MetadataOption[]
  misc_tag?: MetadataOption[]
  study_regions?: string[] // Study regions come from documents, not metadata_options table
}

export function EditMetadataDialog() {
  const [open, setOpen] = useState(false)
  const queryClient = useQueryClient()
  const { data: metadataData, isLoading: loading } = useMetadataOptions()
  const createOption = useCreateMetadataOption()
  const deleteOption = useDeleteMetadataOption()
  
  // Delete confirmation state
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)
  const [deleteConfirmValue, setDeleteConfirmValue] = useState<string>("")
  
  const [activeTab, setActiveTab] = useState<keyof MetadataOptions>("client_category")
  
  // Helper function for optimistic updates
  const updateMetadataOptionsCache = (
    updater: (options: MetadataOptionsResponse['options']) => MetadataOptionsResponse['options']
  ) => {
    queryClient.setQueryData<MetadataOptionsResponse>(queryKeys.metadataOptions, (old) => {
      if (!old?.success) return old
      return {
        ...old,
        options: updater(old.options),
      }
    })
  }

  // Custom mutation for updating options (since optionId is dynamic)
  const updateOption = useMutation<
    MetadataOptionResponse,
    Error,
    { optionId: string; request: UpdateMetadataOptionRequest; category: keyof MetadataOptions }
  >({
    mutationFn: async ({ optionId, request }) => {
      const response = await authorizedFetch(`${getApiUrl('metadataOptions')}/${optionId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      })

      return handleApiResponse<MetadataOptionResponse>(response, 'Failed to update metadata option')
    },
    onMutate: async ({ optionId, request, category }) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: queryKeys.metadataOptions })
      
      // Snapshot previous value
      const previousData = queryClient.getQueryData<MetadataOptionsResponse>(queryKeys.metadataOptions)
      
      // Optimistically update
      updateMetadataOptionsCache((options) => {
        // study_regions is string[], not MetadataOption[], so skip it
        if (category === 'study_regions') {
          return options
        }
        const categoryOptions = options[category as keyof typeof options] as MetadataOption[] | undefined
        if (!categoryOptions) return options
        const updatedOptions = categoryOptions.map((opt) =>
          opt.id === optionId ? { ...opt, value: request.value || opt.value } : opt
        )
        return {
          ...options,
          [category]: updatedOptions,
        }
      })
      
      return { previousData }
    },
    onError: (err, variables, context) => {
      // Rollback on error
      if (context && typeof context === 'object' && 'previousData' in context) {
        const prevData = (context as { previousData?: MetadataOptionsResponse }).previousData
        if (prevData) {
          queryClient.setQueryData(queryKeys.metadataOptions, prevData)
        }
      }
    },
    onSuccess: () => {
      // Refetch to ensure consistency
      queryClient.invalidateQueries({ queryKey: queryKeys.metadataOptions })
    },
  })
  
  // New option form
  const [newValue, setNewValue] = useState("")
  
  // Edit mode
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editValue, setEditValue] = useState("")

  const options: MetadataOptions = metadataData?.success ? {
    ...metadataData.options,
  } : {
    client_category: [],
    consumer_segment: [],
    methodology: [],
    study_type: [],
    misc_tag: [],
    study_regions: [],
  }

  const handleCreateOption = async () => {
    if (!newValue.trim()) {
      toast.error("Please enter a value")
      return
    }

    const value = newValue.trim()
    const category = activeTab
    
    // Snapshot for rollback
    const previousData = queryClient.getQueryData<MetadataOptionsResponse>(queryKeys.metadataOptions)
    
    // Optimistically add to UI
    updateMetadataOptionsCache((options) => {
      const categoryOptions = options[category] || []
      const tempId = `temp-${Date.now()}`
      const newOption: MetadataOption = {
        id: tempId,
        value,
        is_active: true,
      }
      return {
        ...options,
        [category]: [...categoryOptions, newOption],
      }
    })

    try {
      await createOption.mutateAsync({
        category,
        value,
      })
      setNewValue("")
      toast.success("Option created successfully")
      // Refetch to get the real ID
      queryClient.invalidateQueries({ queryKey: queryKeys.metadataOptions })
    } catch (error) {
      // Rollback on error
      if (previousData) {
        queryClient.setQueryData(queryKeys.metadataOptions, previousData)
      }
      const errorMessage = error instanceof Error ? error.message : "Failed to create option"
      toast.error(errorMessage)
    }
  }

  const handleUpdateOption = async (optionId: string) => {
    if (!editValue.trim()) {
      toast.error("Please enter a value")
      return
    }

    if (!optionId) {
      toast.error("Invalid option ID")
      return
    }

    try {
      await updateOption.mutateAsync({
        optionId,
        request: {
          value: editValue.trim(),
        },
        category: activeTab,
      })
      setEditingId(null)
      setEditValue("")
      toast.success("Option updated successfully")
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to update option"
      toast.error(errorMessage)
    }
  }

  const handleDeleteClick = (optionId: string, optionValue: string) => {
    setDeleteConfirmId(optionId)
    setDeleteConfirmValue(optionValue)
  }

  const handleDeleteConfirm = async () => {
    if (!deleteConfirmId) return

    const optionId = deleteConfirmId
    const category = activeTab
    
    // Snapshot for rollback
    const previousData = queryClient.getQueryData<MetadataOptionsResponse>(queryKeys.metadataOptions)
    
    // Optimistically remove from UI
    updateMetadataOptionsCache((options) => {
      // study_regions is string[], not MetadataOption[], so skip it
      if (category === 'study_regions') {
        return options
      }
      const categoryOptions = options[category as keyof typeof options] as MetadataOption[] | undefined
      if (!categoryOptions) return options
      const filteredOptions = categoryOptions.filter((opt) => opt.id !== optionId)
      return {
        ...options,
        [category]: filteredOptions,
      }
    })

    setDeleteConfirmId(null)
    setDeleteConfirmValue("")
    const toastId = toast.loading("Deleting option...")
    
    try {
      await deleteOption.mutateAsync(optionId)
      toast.success("Option deleted successfully", { id: toastId })
      // Refetch to ensure consistency
      queryClient.invalidateQueries({ queryKey: queryKeys.metadataOptions })
    } catch (error) {
      // Rollback on error
      if (previousData) {
        queryClient.setQueryData(queryKeys.metadataOptions, previousData)
      }
      const errorMessage = error instanceof Error ? error.message : "Failed to delete option"
      toast.error(errorMessage, { id: toastId })
    }
  }

  const handleDeleteCancel = () => {
    setDeleteConfirmId(null)
    setDeleteConfirmValue("")
  }

  const startEditing = (option: MetadataOption) => {
    setEditingId(option.id)
    setEditValue(option.value)
  }

  const cancelEditing = () => {
    setEditingId(null)
    setEditValue("")
  }

  const renderOptionsList = (category: keyof MetadataOptions) => {
    // Special handling for study_regions (comes from documents, not metadata_options)
    if (category === 'study_regions') {
      const studyRegions = options.study_regions || []
      return (
        <div className="space-y-3">
          <div className="rounded-md border bg-muted/20 p-4">
            <div className="text-sm text-muted-foreground mb-2">
              Study regions are automatically collected from existing documents. 
              New regions will be added when you create or update documents with new region values.
            </div>
          </div>
          <div className="rounded-md border">
            <div className="max-h-[300px] overflow-y-auto">
              {studyRegions.length === 0 ? (
                <div className="p-4 text-center text-sm text-muted-foreground">
                  No regions found in documents yet
                </div>
              ) : (
                <div className="divide-y">
                  {studyRegions.map((region) => (
                    <div
                      key={region}
                      className="flex items-center justify-between gap-3 p-3 hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex-1">
                        <div className="font-medium">{region}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )
    }

    const categoryOptions = options[category] as MetadataOption[] || []
    const isCreating = createOption.isPending
    const isUpdating = updateOption.isPending
    const isDeleting = deleteOption.isPending

    return (
      <div className="space-y-3">
        <div className="rounded-md border">
          <div className="max-h-[300px] overflow-y-auto">
            {categoryOptions.length === 0 ? (
              <div className="p-4 text-center text-sm text-muted-foreground">
                No options available
              </div>
            ) : (
              <div className="divide-y">
                {categoryOptions
                  .filter((opt) => opt.is_active !== false)
                  .map((option) => {
                    const isEditing = editingId === option.id
                    const isThisUpdating = isEditing && isUpdating
                    
                    return (
                      <div
                        key={option.id}
                        className="flex items-center justify-between gap-3 p-3 hover:bg-muted/50 transition-colors"
                      >
                        {isEditing ? (
                          <>
                            <div className="flex flex-1 gap-2">
                              <Input
                                placeholder="Value"
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                className="flex-1"
                                disabled={isThisUpdating}
                              />
                            </div>
                            <div className="flex gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleUpdateOption(option.id)}
                                disabled={isThisUpdating}
                                className="cursor-pointer"
                              >
                                {isThisUpdating ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Check className="h-4 w-4" />
                                )}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={cancelEditing}
                                disabled={isThisUpdating}
                                className="cursor-pointer"
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="flex-1">
                              <div className="font-medium">{option.value}</div>
                            </div>
                            <div className="flex gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => startEditing(option)}
                                disabled={isUpdating || isDeleting || deleteConfirmId !== null}
                                className="cursor-pointer"
                              >
                                <Edit2 className="h-4 w-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleDeleteClick(option.id, option.value)}
                                disabled={isUpdating || isDeleting || deleteConfirmId !== null}
                                className="cursor-pointer text-destructive hover:text-destructive hover:bg-destructive/10"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </>
                        )}
                      </div>
                    )
                  })}
              </div>
            )}
          </div>
        </div>

        {/* Add new option form */}
        <div className="rounded-md border bg-muted/20 p-3">
          <div className="mb-2 text-sm font-medium">Add New Option</div>
          <div className="flex gap-2">
            <Input
              placeholder="Value (e.g., Technology)"
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              className="flex-1"
              disabled={isCreating}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !isCreating && newValue.trim()) {
                  handleCreateOption()
                }
              }}
            />
            <Button
              onClick={handleCreateOption}
              size="sm"
              disabled={isCreating || !newValue.trim()}
              className="cursor-pointer"
            >
              {isCreating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-1" />
                  Adding...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4 mr-1" />
                  Add
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="ghost" size="sm" className="gap-2 cursor-pointer">
            <Settings className="h-4 w-4" />
            Edit Options
          </Button>
        </DialogTrigger>
        <DialogContent className={"max-w-3xl overflow-y-scroll max-h-screen my-4"}>
          <DialogHeader>
            <DialogTitle>Edit Metadata Options</DialogTitle>
            <DialogDescription>
              Add, edit, or remove metadata options for each category
            </DialogDescription>
          </DialogHeader>

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            </div>
          ) : (
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as keyof MetadataOptions)}>
              <TabsList className="grid w-full grid-cols-6">
                <TabsTrigger value="client_category">Client</TabsTrigger>
                <TabsTrigger value="consumer_segment">Consumer</TabsTrigger>
                <TabsTrigger value="methodology">Method</TabsTrigger>
                <TabsTrigger value="study_type">Study</TabsTrigger>
                <TabsTrigger value="misc_tag">Tags</TabsTrigger>
                <TabsTrigger value="study_regions">Regions</TabsTrigger>
              </TabsList>

              {(Object.keys(categoryLabels) as Array<keyof MetadataOptions>).map((category) => (
                <TabsContent key={category} value={category} className="mt-4">
                  <div className="mb-3">
                    <h3 className="font-semibold">{categoryLabels[category]}</h3>
                    <p className="text-sm text-muted-foreground">
                      {category === 'study_regions' 
                        ? 'View study regions from existing documents'
                        : `Manage options for ${categoryLabels[category].toLowerCase()}`
                      }
                    </p>
                  </div>
                  {renderOptionsList(category)}
                </TabsContent>
              ))}
            </Tabs>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteConfirmId !== null} onOpenChange={(open) => {
        if (!open) {
          handleDeleteCancel()
        }
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Deletion</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete &quot;{deleteConfirmValue}&quot;? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteOption.isPending} className="cursor-pointer">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              disabled={deleteOption.isPending}
              className="cursor-pointer bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteOption.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

