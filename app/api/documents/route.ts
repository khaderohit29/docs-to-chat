import { auth } from "@/auth";
import { db, documents, user } from "@/lib/db";
import { eq, desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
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

    // Fetch documents with creator information
    let result;

    if (isAdmin) {
      // Admin sees all documents
      result = await db
        .select({
          id: documents.id,
          fileName: documents.fileName,
          fileType: documents.fileType,
          fileSize: documents.fileSize,
          anonymizedTitle: documents.anonymizedTitle,
          status: documents.status,
          createdAt: documents.createdAt,
          updatedAt: documents.updatedAt,
          yearOfStudy: documents.yearOfStudy,
          studyRegion: documents.studyRegion,
          companyName: documents.companyName,
          clientCategories: documents.clientCategories,
          studyTypes: documents.studyTypes,
          researchMethodologies: documents.researchMethodologies,
          consumerSegments: documents.consumerSegments,
          miscellaneousTags: documents.miscellaneousTags,
          documentDescription: documents.documentDescription,
          totalChunks: documents.totalChunks,
          createdBy: documents.createdBy,
          creatorName: user.name,
          creatorEmail: user.email,
        })
        .from(documents)
        .leftJoin(user, eq(documents.createdBy, user.id))
        .orderBy(desc(documents.createdAt));
    } else {
      // Regular users see only their own documents
      result = await db
        .select({
          id: documents.id,
          fileName: documents.fileName,
          fileType: documents.fileType,
          fileSize: documents.fileSize,
          anonymizedTitle: documents.anonymizedTitle,
          status: documents.status,
          createdAt: documents.createdAt,
          updatedAt: documents.updatedAt,
          yearOfStudy: documents.yearOfStudy,
          studyRegion: documents.studyRegion,
          companyName: documents.companyName,
          clientCategories: documents.clientCategories,
          studyTypes: documents.studyTypes,
          researchMethodologies: documents.researchMethodologies,
          consumerSegments: documents.consumerSegments,
          miscellaneousTags: documents.miscellaneousTags,
          documentDescription: documents.documentDescription,
          totalChunks: documents.totalChunks,
          createdBy: documents.createdBy,
          creatorName: user.name,
          creatorEmail: user.email,
        })
        .from(documents)
        .leftJoin(user, eq(documents.createdBy, user.id))
        .where(eq(documents.createdBy, userId))
        .orderBy(desc(documents.createdAt));
    }

    // Map to snake_case for backward compatibility with frontend
    const mappedDocuments = result.map((doc) => ({
      id: doc.id,
      file_name: doc.fileName,
      file_type: doc.fileType,
      file_size: doc.fileSize,
      anonymized_title: doc.anonymizedTitle,
      status: doc.status,
      created_at: doc.createdAt,
      updated_at: doc.updatedAt,
      year_of_study: doc.yearOfStudy,
      study_region: doc.studyRegion,
      company_name: doc.companyName,
      client_categories: doc.clientCategories,
      study_types: doc.studyTypes,
      research_methodologies: doc.researchMethodologies,
      consumer_segments: doc.consumerSegments,
      miscellaneous_tags: doc.miscellaneousTags,
      document_description: doc.documentDescription,
      total_chunks: doc.totalChunks,
      created_by: doc.createdBy,
      creator_name: doc.creatorName,
      creator_email: doc.creatorEmail,
    }));

    return NextResponse.json({
      success: true,
      documents: mappedDocuments,
      total: mappedDocuments.length,
    });
  } catch (error: unknown) {
    console.error("Error fetching documents:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}

