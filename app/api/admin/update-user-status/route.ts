import { auth } from "@/auth";
import { pool } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

const VALID_STATUSES = ["pending", "approved", "suspended"] as const;

type ValidStatus = (typeof VALID_STATUSES)[number];

export async function POST(request: NextRequest) {
  try {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRole = session.user.role;
    if (!userRole || !userRole.includes("admin")) {
      return NextResponse.json({ error: "Forbidden: Admin access required" }, { status: 403 });
    }

    const body = (await request.json()) as { userId?: string; status?: ValidStatus };
    const { userId, status } = body;

    if (!userId || !status) {
      return NextResponse.json({ error: "User ID and status are required" }, { status: 400 });
    }

    if (!VALID_STATUSES.includes(status)) {
      return NextResponse.json(
        { error: `Invalid status. Allowed values: ${VALID_STATUSES.join(", ")}` },
        { status: 400 }
      );
    }

    if (!pool) {
      return NextResponse.json({ error: "Database connection not available" }, { status: 500 });
    }

    const result = await pool.query(
      `
        UPDATE "user"
        SET "accountStatus" = $1, "updatedAt" = NOW()
        WHERE id = $2
        RETURNING id, email, role, "accountStatus", "updatedAt"
      `,
      [status, userId]
    );

    if (result.rows.length === 0) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      user: result.rows[0],
    });
  } catch (error) {
    console.error("Error updating user status:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 }
    );
  }
}

