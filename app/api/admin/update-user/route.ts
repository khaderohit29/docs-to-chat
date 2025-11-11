import { auth } from "@/auth";
import { pool } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

const VALID_STATUSES = ["pending", "approved", "suspended"] as const;

export async function POST(request: NextRequest) {
  try {
    // Check if user is authenticated and has admin role
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session?.user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Check if user has admin role
    const userRole = session.user.role;
    if (!userRole || !userRole.includes("admin")) {
      return NextResponse.json(
        { error: "Forbidden: Admin access required" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { userId, name, email, accountStatus } = body as {
      userId?: string;
      name?: string;
      email?: string;
      accountStatus?: string;
    };

    if (!userId) {
      return NextResponse.json(
        { error: "User ID is required" },
        { status: 400 }
      );
    }

    if (accountStatus && !VALID_STATUSES.includes(accountStatus as (typeof VALID_STATUSES)[number])) {
      return NextResponse.json(
        { error: `Invalid account status. Allowed values: ${VALID_STATUSES.join(", ")}` },
        { status: 400 }
      );
    }

    // Update user in database
    if (!pool) {
      return NextResponse.json(
        { error: "Database connection not available" },
        { status: 500 }
      );
    }

    const updateFields: string[] = [];
    const updateValues: any[] = [];
    let paramIndex = 1;

    if (name !== undefined) {
      updateFields.push(`name = $${paramIndex++}`);
      updateValues.push(name);
    }

    if (email !== undefined) {
      updateFields.push(`email = $${paramIndex++}`);
      updateValues.push(email);
    }

    if (accountStatus !== undefined) {
      updateFields.push(`"accountStatus" = $${paramIndex++}`);
      updateValues.push(accountStatus);
    }

    if (updateFields.length === 0) {
      return NextResponse.json(
        { error: "No fields to update" },
        { status: 400 }
      );
    }

    updateFields.push(`"updatedAt" = NOW()`);
    updateValues.push(userId);

    const query = `
      UPDATE "user"
      SET ${updateFields.join(", ")}
      WHERE id = $${paramIndex}
      RETURNING id, name, email, role, "accountStatus", "createdAt", "updatedAt"
    `;

    const result = await pool.query(query, updateValues);

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      user: result.rows[0],
    });
  } catch (error: any) {
    console.error("Error updating user:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}

