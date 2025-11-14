import { auth } from "@/auth"
import { db, documents, documentChunks } from "@/lib/db"
import { sql, gte } from "drizzle-orm"
import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  try {
    // Check if user is authenticated
    const session = await auth.api.getSession({
      headers: request.headers,
    })

    if (!session?.user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    // Get user role
    const userRole = session.user.role
    const isAdmin = userRole && (Array.isArray(userRole) ? userRole.includes("admin") : userRole === "admin")

    // Calculate total documents
    const totalDocsResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(documents)

    const totalDocuments = totalDocsResult[0]?.count || 0

    // Calculate documents by status
    const statusCounts = await db
      .select({
        status: documents.status,
        count: sql<number>`count(*)`,
      })
      .from(documents)
      .groupBy(documents.status)

    const statusMap = new Map<string, number>()
    statusCounts.forEach((row) => {
      statusMap.set(row.status, row.count)
    })

    // Calculate total chunks
    const totalChunksResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(documentChunks)

    const totalChunks = totalChunksResult[0]?.count || 0

    // Calculate total storage
    const totalSizeResult = await db
      .select({
        total: sql<number>`coalesce(sum(${documents.fileSize}), 0)`,
      })
      .from(documents)

    const totalSizeBytes = totalSizeResult[0]?.total || 0
    const totalSizeMB = totalSizeBytes / (1024 * 1024)

    // Calculate unique creators (admin only)
    let uniqueCreators = 0
    if (isAdmin) {
      const creatorsResult = await db
        .select({
          count: sql<number>`count(distinct ${documents.createdBy})`,
        })
        .from(documents)
        .where(sql`${documents.createdBy} is not null`)

      uniqueCreators = creatorsResult[0]?.count || 0
    }

    // Calculate unique regions
    const regionsResult = await db
      .select({
        count: sql<number>`count(distinct ${documents.studyRegion})`,
      })
      .from(documents)
      .where(sql`${documents.studyRegion} is not null`)

    const uniqueRegions = regionsResult[0]?.count || 0

    // Calculate documents with metadata
    // Check if any of the array fields have elements using cardinality
    const withMetadataResult = await db
      .select({
        count: sql<number>`count(*)`,
      })
      .from(documents)
      .where(
        sql`(
          cardinality(${documents.clientCategories}) > 0 OR
          cardinality(${documents.studyTypes}) > 0 OR
          cardinality(${documents.researchMethodologies}) > 0 OR
          cardinality(${documents.consumerSegments}) > 0 OR
          cardinality(${documents.miscellaneousTags}) > 0
        )`
      )

    const documentsWithMetadata = withMetadataResult[0]?.count || 0
    const metadataCoverage = totalDocuments > 0 
      ? (documentsWithMetadata / totalDocuments) * 100 
      : 0

    // Calculate recent documents (last 30 days)
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
    
    const recentDocsResult = await db
      .select({
        count: sql<number>`count(*)`,
      })
      .from(documents)
      .where(gte(documents.createdAt, thirtyDaysAgo))

    const recentDocuments = recentDocsResult[0]?.count || 0

    return NextResponse.json({
      success: true,
      totalDocuments,
      totalChunks,
      totalSizeMB,
      uniqueCreators,
      uniqueRegions,
      metadataCoverage,
      recentDocuments,
      statusCounts: Object.fromEntries(statusMap),
    })
  } catch (error: unknown) {
    console.error("Error fetching document statistics:", error)
    const errorMessage = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}

