import { auth } from "@/auth";
import { db, documents } from "@/lib/db";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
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

    const { id } = await params;
    const documentId = id;
    const body = await request.json();
    const {
      anonymized_title,
      year_of_study,
      study_region,
      company_name,
      client_categories,
      study_types,
      research_methodologies,
      consumer_segments,
      miscellaneous_tags,
      document_description,
    } = body;

    // First, check if document exists and user has permission
    const existingDoc = await db
      .select({ createdBy: documents.createdBy })
      .from(documents)
      .where(eq(documents.id, documentId))
      .limit(1);

    if (existingDoc.length === 0) {
      return NextResponse.json(
        { error: "Document not found" },
        { status: 404 }
      );
    }

    // Check permissions: admin or document creator
    if (!isAdmin && existingDoc[0].createdBy !== userId) {
      return NextResponse.json(
        { error: "Forbidden: You can only edit your own documents" },
        { status: 403 }
      );
    }

    // Build update object with only defined fields
    const updateData: Partial<{
      anonymizedTitle: string;
      yearOfStudy: string | null;
      studyRegion: string | null;
      companyName: string | null;
      clientCategories: string[];
      studyTypes: string[];
      researchMethodologies: string[];
      consumerSegments: string[];
      miscellaneousTags: string[];
      documentDescription: string | null;
      updatedAt: Date;
    }> = { updatedAt: new Date() };

    if (anonymized_title !== undefined) {
      updateData.anonymizedTitle = anonymized_title;
    }

    if (year_of_study !== undefined) {
      updateData.yearOfStudy = year_of_study;
    }

    if (study_region !== undefined) {
      updateData.studyRegion = study_region;
    }

    if (company_name !== undefined) {
      updateData.companyName = company_name;
    }

    if (client_categories !== undefined) {
      updateData.clientCategories = Array.isArray(client_categories) ? client_categories : [];
    }

    if (study_types !== undefined) {
      updateData.studyTypes = Array.isArray(study_types) ? study_types : [];
    }

    if (research_methodologies !== undefined) {
      updateData.researchMethodologies = Array.isArray(research_methodologies) ? research_methodologies : [];
    }

    if (consumer_segments !== undefined) {
      updateData.consumerSegments = Array.isArray(consumer_segments) ? consumer_segments : [];
    }

    if (miscellaneous_tags !== undefined) {
      updateData.miscellaneousTags = Array.isArray(miscellaneous_tags) ? miscellaneous_tags : [];
    }

    if (document_description !== undefined) {
      updateData.documentDescription = document_description;
    }

    // Check if there are fields to update (besides updatedAt)
    if (Object.keys(updateData).length === 1) {
      return NextResponse.json(
        { error: "No fields to update" },
        { status: 400 }
      );
    }

    // Update document
    const result = await db
      .update(documents)
      .set(updateData)
      .where(eq(documents.id, documentId))
      .returning();

    if (result.length === 0) {
      return NextResponse.json(
        { error: "Failed to update document" },
        { status: 500 }
      );
    }

    // Map to snake_case for backward compatibility with frontend
    const updatedDoc = result[0];
    const mappedDocument = {
      id: updatedDoc.id,
      file_name: updatedDoc.fileName,
      file_type: updatedDoc.fileType,
      file_size: updatedDoc.fileSize,
      anonymized_title: updatedDoc.anonymizedTitle,
      status: updatedDoc.status,
      created_at: updatedDoc.createdAt,
      updated_at: updatedDoc.updatedAt,
      year_of_study: updatedDoc.yearOfStudy,
      study_region: updatedDoc.studyRegion,
      company_name: updatedDoc.companyName,
      client_categories: updatedDoc.clientCategories,
      study_types: updatedDoc.studyTypes,
      research_methodologies: updatedDoc.researchMethodologies,
      consumer_segments: updatedDoc.consumerSegments,
      miscellaneous_tags: updatedDoc.miscellaneousTags,
      document_description: updatedDoc.documentDescription,
      total_chunks: updatedDoc.totalChunks,
      created_by: updatedDoc.createdBy,
    };

    return NextResponse.json({
      success: true,
      document: mappedDocument,
    });
  } catch (error: unknown) {
    console.error("Error updating document:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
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

    const { id } = await params;
    const documentId = id;

    // First, check if document exists and user has permission
    const existingDoc = await db
      .select({ createdBy: documents.createdBy })
      .from(documents)
      .where(eq(documents.id, documentId))
      .limit(1);

    if (existingDoc.length === 0) {
      return NextResponse.json(
        { error: "Document not found" },
        { status: 404 }
      );
    }

    // Check permissions: admin or document creator
    if (!isAdmin && existingDoc[0].createdBy !== userId) {
      return NextResponse.json(
        { error: "Forbidden: You can only delete your own documents" },
        { status: 403 }
      );
    }

    // Delete document (cascade will delete chunks)
    const result = await db
      .delete(documents)
      .where(eq(documents.id, documentId))
      .returning({ id: documents.id });

    if (result.length === 0) {
      return NextResponse.json(
        { error: "Failed to delete document" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Document deleted successfully",
    });
  } catch (error: unknown) {
    console.error("Error deleting document:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}

