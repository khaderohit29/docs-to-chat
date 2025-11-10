"use client"

import React, { useState, useEffect } from "react"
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

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Settings, Plus, Trash2, Check, X, Edit2 } from "lucide-react"
import { API_CONFIG } from "@/lib/api-config"
import { authorizedFetch } from "@/lib/authorized-fetch"

interface MetadataOption {
  id: string
  value: string
  is_active?: boolean
}

interface MetadataOptions {
  client_category: MetadataOption[]
  consumer_segment: MetadataOption[]
  methodology: MetadataOption[]
  study_type: MetadataOption[]
  misc_tag: MetadataOption[]
}

const categoryLabels = {
  client_category: "Client Categories",
  consumer_segment: "Consumer Segments",
  methodology: "Research Methodologies",
  study_type: "Study Types",
  misc_tag: "Miscellaneous Tags",
}

interface EditMetadataDialogProps {
  onOptionsUpdated?: () => void
}

export function EditMetadataDialog({ onOptionsUpdated }: EditMetadataDialogProps) {
  const [open, setOpen] = useState(false)
  const [options, setOptions] = useState<MetadataOptions>({
    client_category: [],
    consumer_segment: [],
    methodology: [],
    study_type: [],
    misc_tag: [],
  })
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<keyof MetadataOptions>("client_category")
  
  // New option form
  const [newValue, setNewValue] = useState("")
  
  // Edit mode
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editValue, setEditValue] = useState("")

  useEffect(() => {
    if (open) {
      fetchOptions()
    }
  }, [open])

  const fetchOptions = async () => {
    setLoading(true)
    try {
      const response = await authorizedFetch(`${API_CONFIG.baseUrl}/metadata-options`)
      const data = await response.json()
      if (data.success) {
        setOptions(data.options)
      }
    } catch (error) {
      console.error("Failed to fetch metadata options:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleCreateOption = async () => {
    if (!newValue.trim()) {
      alert("Please enter a value")
      return
    }

    try {
      const response = await authorizedFetch(`${API_CONFIG.baseUrl}/metadata-options`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: activeTab,
          value: newValue.trim(),
        }),
      })

      const data = await response.json()
      if (data.success) {
        await fetchOptions()
        setNewValue("")
        onOptionsUpdated?.()
      } else {
        alert(data.message || "Failed to create option")
      }
    } catch (error) {
      console.error("Failed to create option:", error)
      alert("Failed to create option")
    }
  }

  const handleUpdateOption = async (optionId: string) => {
    if (!editValue.trim()) {
      alert("Please enter a value")
      return
    }

    try {
      const response = await authorizedFetch(`${API_CONFIG.baseUrl}/metadata-options/${optionId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          value: editValue.trim(),
        }),
      })

      const data = await response.json()
      if (data.success) {
        await fetchOptions()
        setEditingId(null)
        setEditValue("")
        onOptionsUpdated?.()
      } else {
        alert(data.message || "Failed to update option")
      }
    } catch (error) {
      console.error("Failed to update option:", error)
      alert("Failed to update option")
    }
  }

  const handleDeleteOption = async (optionId: string) => {
    if (!confirm("Are you sure you want to delete this option?")) {
      return
    }

    try {
      const response = await authorizedFetch(`${API_CONFIG.baseUrl}/metadata-options/${optionId}`, {
        method: "DELETE",
      })

      const data = await response.json()
      if (data.success) {
        await fetchOptions()
        onOptionsUpdated?.()
      } else {
        alert(data.message || "Failed to delete option")
      }
    } catch (error) {
      console.error("Failed to delete option:", error)
      alert("Failed to delete option")
    }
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
    const categoryOptions = options[category] || []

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
                  .map((option) => (
                    <div
                      key={option.id}
                      className="flex items-center justify-between gap-3 p-3 hover:bg-muted/50"
                    >
                      {editingId === option.id ? (
                        <>
                          <div className="flex flex-1 gap-2">
                            <Input
                              placeholder="Value"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              className="flex-1"
                            />
                          </div>
                          <div className="flex gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleUpdateOption(option.id)}
                            >
                              <Check className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={cancelEditing}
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
                            >
                              <Edit2 className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDeleteOption(option.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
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
            />
            <Button onClick={handleCreateOption} size="sm">
              <Plus className="mr-1 h-4 w-4" />
              Add
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-2">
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
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="client_category">Client</TabsTrigger>
              <TabsTrigger value="consumer_segment">Consumer</TabsTrigger>
              <TabsTrigger value="methodology">Method</TabsTrigger>
              <TabsTrigger value="study_type">Study</TabsTrigger>
              <TabsTrigger value="misc_tag">Tags</TabsTrigger>
            </TabsList>

            {(Object.keys(categoryLabels) as Array<keyof MetadataOptions>).map((category) => (
              <TabsContent key={category} value={category} className="mt-4">
                <div className="mb-3">
                  <h3 className="font-semibold">{categoryLabels[category]}</h3>
                  <p className="text-sm text-muted-foreground">
                    Manage options for {categoryLabels[category].toLowerCase()}
                  </p>
                </div>
                {renderOptionsList(category)}
              </TabsContent>
            ))}
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  )
}

