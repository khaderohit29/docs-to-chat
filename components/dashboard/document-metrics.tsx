"use client"

import { useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  FileText,
  CheckCircle2,
  Clock,
  AlertCircle,
  Calendar,
  Tag,
  Globe,
  Users,
} from "lucide-react"
import type { Document } from "@/lib/hooks/api"

interface DocumentMetricsProps {
  documents: Document[]
  isAdmin: boolean
}

export function DocumentMetrics({ documents, isAdmin }: DocumentMetricsProps) {
  const metrics = useMemo(() => {
    const total = documents.length
    const processed = documents.filter((d) => d.status === "processed").length
    const processing = documents.filter((d) => d.status === "processing").length
    const failed = documents.filter((d) => d.status === "failed").length
    const uploaded = documents.filter((d) => d.status === "uploaded").length

    const totalChunks = documents.reduce((sum, d) => sum + (d.total_chunks || 0), 0)
    const totalSize = documents.reduce((sum, d) => sum + (d.file_size || 0), 0)
    const totalSizeMB = totalSize / (1024 * 1024)

    // Unique creators count (admin only)
    const uniqueCreators = isAdmin
      ? new Set(documents.map((d) => d.created_by).filter(Boolean)).size
      : 0

    // Year distribution
    const years = documents
      .map((d) => d.year_of_study)
      .filter(Boolean)
      .map((y) => parseInt(y!))
    const uniqueYears = new Set(years).size
    const latestYear = years.length > 0 ? Math.max(...years) : null
    const oldestYear = years.length > 0 ? Math.min(...years) : null

    // Category distribution (client_categories)
    const categoryCounts = new Map<string, number>()
    documents.forEach((d) => {
      d.client_categories?.forEach((cat) => {
        categoryCounts.set(cat, (categoryCounts.get(cat) || 0) + 1)
      })
    })
    const topCategories = Array.from(categoryCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)

    // Region distribution
    const regionCounts = new Map<string, number>()
    documents.forEach((d) => {
      if (d.study_region) {
        regionCounts.set(d.study_region, (regionCounts.get(d.study_region) || 0) + 1)
      }
    })
    const topRegions = Array.from(regionCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
    const uniqueRegions = regionCounts.size

    // Study types distribution
    const studyTypeCounts = new Map<string, number>()
    documents.forEach((d) => {
      d.study_types?.forEach((type) => {
        studyTypeCounts.set(type, (studyTypeCounts.get(type) || 0) + 1)
      })
    })
    const topStudyTypes = Array.from(studyTypeCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)

    return {
      total,
      processed,
      processing,
      failed,
      uploaded,
      totalChunks,
      totalSizeMB,
      uniqueCreators,
      uniqueYears,
      latestYear,
      oldestYear,
      uniqueRegions,
      topCategories,
      topRegions,
      topStudyTypes,
    }
  }, [documents, isAdmin])

  const formatFileSize = (mb: number) => {
    if (mb < 1024) return `${mb.toFixed(1)} MB`
    return `${(mb / 1024).toFixed(2)} GB`
  }

  return (
    <div className="space-y-3">
      {/* Main Stats Row - More Compact */}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        {/* Total Documents - More Compact */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
            <CardTitle className="text-sm font-medium">Total Documents</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="pt-0">
            <div className="flex items-baseline gap-3 mb-2">
              <div className="text-2xl font-bold">{metrics.total}</div>
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="default" className="text-xs h-5">
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                  {metrics.processed}
                </Badge>
                {metrics.processing > 0 && (
                  <Badge variant="secondary" className="text-xs h-5">
                    <Clock className="h-3 w-3 mr-1" />
                    {metrics.processing}
                  </Badge>
                )}
                {metrics.uploaded > 0 && (
                  <Badge variant="outline" className="text-xs h-5">
                    {metrics.uploaded}
                  </Badge>
                )}
                {metrics.failed > 0 && (
                  <Badge variant="destructive" className="text-xs h-5">
                    <AlertCircle className="h-3 w-3 mr-1" />
                    {metrics.failed}
                  </Badge>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span>{metrics.totalChunks.toLocaleString()} chunks</span>
              <span>•</span>
              <span>{formatFileSize(metrics.totalSizeMB)}</span>
              {isAdmin && metrics.uniqueCreators > 0 && (
                <>
                  <span>•</span>
                  <span>{metrics.uniqueCreators} creator{metrics.uniqueCreators !== 1 ? 's' : ''}</span>
                </>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Year Range */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
            <CardTitle className="text-sm font-medium">Year Range</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="pt-0">
            <div className="text-xl font-bold">
              {metrics.oldestYear && metrics.latestYear
                ? `${metrics.oldestYear} - ${metrics.latestYear}`
                : "N/A"}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {metrics.uniqueYears} unique years
            </p>
          </CardContent>
        </Card>

        {/* Active Users or Regions Count */}
        {isAdmin ? (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
              <CardTitle className="text-sm font-medium">Creators</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="pt-0">
              <div className="text-xl font-bold">{metrics.uniqueCreators}</div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Users with documents
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
              <CardTitle className="text-sm font-medium">Regions</CardTitle>
              <Globe className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="pt-0">
              <div className="text-xl font-bold">{metrics.uniqueRegions}</div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Unique regions
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Category and Region Breakdown - More Compact */}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {/* Top Categories */}
        {metrics.topCategories.length > 0 && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
              <CardTitle className="text-sm font-medium">Categories</CardTitle>
              <Tag className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="pt-0">
              <div className="space-y-1.5">
                {metrics.topCategories.map(([category, count]) => (
                  <div key={category} className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground truncate flex-1">{category}</span>
                    <Badge variant="secondary" className="text-xs h-5 ml-2">
                      {count}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Top Regions */}
        {metrics.topRegions.length > 0 && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
              <CardTitle className="text-sm font-medium">Regions</CardTitle>
              <Globe className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="pt-0">
              <div className="space-y-1.5">
                {metrics.topRegions.map(([region, count]) => (
                  <div key={region} className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground truncate flex-1">{region}</span>
                    <Badge variant="outline" className="text-xs h-5 ml-2">
                      {count}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Top Study Types */}
        {metrics.topStudyTypes.length > 0 && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
              <CardTitle className="text-sm font-medium">Study Types</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="pt-0">
              <div className="space-y-1.5">
                {metrics.topStudyTypes.map(([type, count]) => (
                  <div key={type} className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground truncate flex-1">{type}</span>
                    <Badge variant="outline" className="text-xs h-5 ml-2">
                      {count}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}

