import { auth } from "@/auth";
import { pool } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session?.user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const userRole = session.user.role;
    const userId = session.user.id;
    const isAdmin = userRole && (Array.isArray(userRole) ? userRole.includes("admin") : userRole === "admin");

    const documentId = params.id;
    const body = await request.json();
    const {
      anonymized_title,
      year_of_study,
      study_region,
      client_categories,
      study_types,
      research_methodologies,
      consumer_segments,
      miscellaneous_tags,
      document_description,
    } = body;

    if (!pool) {
      return NextResponse.json(
        { error: "Database connection not available" },
        { status: 500 }
      );
    }

    // First, check if document exists and user has permission
    const checkQuery = `SELECT created_by FROM documents WHERE id = $1`;
    const checkResult = await pool.query(checkQuery, [documentId]);

    if (checkResult.rows.length === 0) {
      return NextResponse.json(
        { error: "Document not found" },
        { status: 404 }
      );
    }

    const document = checkResult.rows[0];

    // Check permissions: admin or document creator
    if (!isAdmin && document.created_by !== userId) {
      return NextResponse.json(
        { error: "Forbidden: You can only edit your own documents" },
        { status: 403 }
      );
    }

    // Build update query
    const updateFields: string[] = [];
    const updateValues: any[] = [];
    let paramIndex = 1;

    if (anonymized_title !== undefined) {
      updateFields.push(`anonymized_title = $${paramIndex++}`);
      updateValues.push(anonymized_title);
    }

    if (year_of_study !== undefined) {
      updateFields.push(`year_of_study = $${paramIndex++}`);
      updateValues.push(year_of_study);
    }

    if (study_region !== undefined) {
      updateFields.push(`study_region = $${paramIndex++}`);
      updateValues.push(study_region);
    }

    if (client_categories !== undefined) {
      updateFields.push(`client_categories = $${paramIndex++}`);
      updateValues.push(Array.isArray(client_categories) ? client_categories : []);
    }

    if (study_types !== undefined) {
      updateFields.push(`study_types = $${paramIndex++}`);
      updateValues.push(Array.isArray(study_types) ? study_types : []);
    }

    if (research_methodologies !== undefined) {
      updateFields.push(`research_methodologies = $${paramIndex++}`);
      updateValues.push(Array.isArray(research_methodologies) ? research_methodologies : []);
    }

    if (consumer_segments !== undefined) {
      updateFields.push(`consumer_segments = $${paramIndex++}`);
      updateValues.push(Array.isArray(consumer_segments) ? consumer_segments : []);
    }

    if (miscellaneous_tags !== undefined) {
      updateFields.push(`miscellaneous_tags = $${paramIndex++}`);
      updateValues.push(Array.isArray(miscellaneous_tags) ? miscellaneous_tags : []);
    }

    if (document_description !== undefined) {
      updateFields.push(`document_description = $${paramIndex++}`);
      updateValues.push(document_description);
    }

    if (updateFields.length === 0) {
      return NextResponse.json(
        { error: "No fields to update" },
        { status: 400 }
      );
    }

    updateFields.push(`updated_at = NOW()`);
    updateValues.push(documentId);

    const updateQuery = `
      UPDATE documents
      SET ${updateFields.join(", ")}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const result = await pool.query(updateQuery, updateValues);

    return NextResponse.json({
      success: true,
      document: result.rows[0],
    });
  } catch (error: any) {
    console.error("Error updating document:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session?.user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const userRole = session.user.role;
    const userId = session.user.id;
    const isAdmin = userRole && (Array.isArray(userRole) ? userRole.includes("admin") : userRole === "admin");

    const documentId = params.id;

    if (!pool) {
      return NextResponse.json(
        { error: "Database connection not available" },
        { status: 500 }
      );
    }

    // First, check if document exists and user has permission
    const checkQuery = `SELECT created_by FROM documents WHERE id = $1`;
    const checkResult = await pool.query(checkQuery, [documentId]);

    if (checkResult.rows.length === 0) {
      return NextResponse.json(
        { error: "Document not found" },
        { status: 404 }
      );
    }

    const document = checkResult.rows[0];

    // Check permissions: admin or document creator
    if (!isAdmin && document.created_by !== userId) {
      return NextResponse.json(
        { error: "Forbidden: You can only delete your own documents" },
        { status: 403 }
      );
    }

    // Delete document (cascade will delete chunks)
    const deleteQuery = `DELETE FROM documents WHERE id = $1 RETURNING id`;
    const result = await pool.query(deleteQuery, [documentId]);

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: "Failed to delete document" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Document deleted successfully",
    });
  } catch (error: any) {
    console.error("Error deleting document:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}

