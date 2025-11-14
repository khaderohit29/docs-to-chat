import { auth } from "@/auth"
import { db, session as sessionTable } from "@/lib/db"
import { sql, gte } from "drizzle-orm"
import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  try {
    // Check if user is authenticated and has admin role
    const session = await auth.api.getSession({
      headers: request.headers,
    })

    if (!session?.user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    // Check if user has admin role
    const userRole = session.user.role
    if (!userRole || !userRole.includes("admin")) {
      return NextResponse.json(
        { error: "Forbidden: Admin access required" },
        { status: 403 }
      )
    }

    // Calculate active sessions (sessions that haven't expired)
    const now = new Date()
    const activeSessionsResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(sessionTable)
      .where(gte(sessionTable.expiresAt, now))

    const activeSessions = activeSessionsResult[0]?.count || 0

    // Calculate total sessions
    const totalSessionsResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(sessionTable)

    const totalSessions = totalSessionsResult[0]?.count || 0

    return NextResponse.json({
      success: true,
      activeSessions,
      totalSessions,
    })
  } catch (error: unknown) {
    console.error("Error fetching user statistics:", error)
    const errorMessage = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}

