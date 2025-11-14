import { auth } from "@/auth";
import { db, user } from "@/lib/db";
import { eq } from "drizzle-orm";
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

    // Build update object with only defined fields
    const updateData: Partial<{ name: string; email: string; accountStatus: string; updatedAt: Date }> = { updatedAt: new Date() };

    if (name !== undefined) {
      updateData.name = name;
    }

    if (email !== undefined) {
      updateData.email = email;
    }

    if (accountStatus !== undefined) {
      updateData.accountStatus = accountStatus;
    }

    // Check if there are fields to update (besides updatedAt)
    if (Object.keys(updateData).length === 1) {
      return NextResponse.json(
        { error: "No fields to update" },
        { status: 400 }
      );
    }

    // Update user
    const result = await db
      .update(user)
      .set(updateData)
      .where(eq(user.id, userId))
      .returning();

    if (result.length === 0) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      user: result[0],
    });
  } catch (error: unknown) {
    console.error("Error updating user:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}

