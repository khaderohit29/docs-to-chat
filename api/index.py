"""
Main FastAPI Application

Quantum Document Processor API with type-safe endpoints using SQLAlchemy + Pydantic.
"""
import asyncio
import logging
from contextlib import asynccontextmanager
from datetime import datetime
from typing import Any, Dict
from uuid import UUID

from fastapi import Depends, FastAPI, File, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from api.config import settings
from api.db import close_db, get_db, init_db
from api.dependencies import (
    get_chunk_repository,
    get_document_repository,
    get_metadata_repository,
)
from api.repositories import ChunkRepository, DocumentRepository, MetadataRepository
from api.schemas import (
    AnonymizeRequest,
    AnonymizeResponse,
    CreateMetadataOptionRequest,
    DocumentSearchRequest,
    DocumentSearchResponse,
    DocumentSearchResult,
    DocumentSubmitRequest,
    DocumentSubmitResponse,
    ExtractMetadataResponse,
    HealthResponse,
    MetadataOptionItem,
    MetadataOptionResponseWrapper,
    MetadataOptionsResponse,
    UpdateMetadataOptionRequest,
)
from api.services.document_service import DocumentService
from api.services.gemini_service import anonymize_content
from api.utils.auth import AuthenticationError, authenticate_bearer_token
from api.utils.image_utils import cleanup_old_pdfs

# Logger
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage application lifespan - startup and shutdown"""
    # Startup
    logger.info("🚀 Starting Quantum Document Processor API v%s", settings.API_VERSION)
    try:
        await init_db()
        logger.info("✓ Database initialized successfully")
    except Exception as e:
        logger.error(f"❌ Failed to initialize database: {e}")
        raise
    
    # Clean up old PDF files on startup (older than 24 hours)
    try:
        deleted_count = cleanup_old_pdfs(max_age_hours=24)
        if deleted_count > 0:
            logger.info(f"✓ Cleaned up {deleted_count} old PDF files on startup")
    except Exception as e:
        logger.warning(f"Failed to cleanup old PDFs on startup: {e}")
    
    yield
    
    # Shutdown
    logger.info("Shutting down application...")
    await close_db()
    logger.info("✓ Database connections closed")


# Initialize FastAPI app
# Note: File upload size limits are handled by:
# 1. Frontend validation (250MB in step-upload.tsx)
# 2. Uvicorn server configuration (see run.py)
# 3. Starlette's default handling (supports large files by default)
app = FastAPI(
    title=settings.API_TITLE,
    version=settings.API_VERSION,
    description="Multi-format document processing with AI and vector search",
    lifespan=lifespan,
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    max_age=3600,  # Cache preflight requests for 1 hour
)

# Initialize services (keep existing document processing logic)
document_service = DocumentService()

PUBLIC_PATHS = {"/health"}
PUBLIC_PATH_PREFIXES = ("/docs", "/redoc", "/openapi")


@app.middleware("http")
async def better_auth_middleware(request: Request, call_next):
    """
    Authenticate incoming requests using Better Auth JWT tokens.
    
    Public paths (health checks, API docs) bypass authentication.
    All other requests require a valid Bearer token in the Authorization header.
    """
    path = request.url.path

    # Allow OPTIONS requests for CORS preflight
    if request.method == "OPTIONS":
        return await call_next(request)

    # Allow public paths without authentication
    if path in PUBLIC_PATHS or path.startswith("/health/") or any(
        path.startswith(prefix) for prefix in PUBLIC_PATH_PREFIXES
    ):
        return await call_next(request)

    # Authenticate all other requests
    try:
        claims = await authenticate_bearer_token(request.headers.get("Authorization"))
        request.state.user = claims
    except AuthenticationError as auth_error:
        # Return error response with CORS headers if needed
        response = JSONResponse(
            status_code=auth_error.status_code,
            content={"detail": auth_error.detail},
        )
        origin = request.headers.get("origin")
        if origin and origin in settings.cors_origins_list:
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Access-Control-Allow-Credentials"] = "true"
        return response

    return await call_next(request)


@app.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    """Health check endpoint."""
    return HealthResponse(
        status="ok",
        version=settings.API_VERSION
    )


@app.post("/extract-metadata", response_model=ExtractMetadataResponse)
async def extract_metadata(
    http_request: Request,
    file: UploadFile = File(...),
    metadata_repo: MetadataRepository = Depends(get_metadata_repository),
) -> ExtractMetadataResponse:
    """
    Extract metadata from various document types (PDF, PPTX, DOCX, XLSX, TXT).
    
    Extracts the following metadata fields:
    - Title: Document/report title
    - Region: Geographical region mentioned
    - Year: Year of study/publication
    - Company Name: Primary company or organization name
    - Company Category: Derived company category (FMCG, Automotive, etc.)
    - Research Methodologies: Array of research methodologies
    - Study Types: Array of study types
    - Consumer Segments: Array of consumer segments
    - Miscellaneous Tags: Array of relevant tags
    
    Gemini usage is automatically determined based on file type:
    - PDF/PPTX: Always uses Gemini Vision
    - DOCX/XLSX/TXT: Uses text extraction with Gemini for metadata
    
    Args:
        file: The uploaded file
        metadata_repo: Metadata repository for fetching available options
        
    Returns:
        Extracted metadata and page information
    """
    # Validate file
    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename is required")
    
    # Detect file type
    file_type, error = document_service.detect_file_type(file.filename)
    if error:
        raise HTTPException(status_code=415, detail=error)
    
    # Auto-detect whether to use Gemini based on file type
    use_gemini = document_service.should_use_gemini_by_default(file_type)
    
    # Read file data
    try:
        file_data = await file.read()
    except Exception as e:
        logger.exception("Failed to read uploaded file: %s", file.filename)
        raise HTTPException(
            status_code=400,
            detail=f"Failed to read uploaded file: {str(e)}"
        )
    
    # Fetch metadata options from database
    metadata_options = None
    try:
        grouped_options = await metadata_repo.get_all_grouped(active_only=True)
        # Convert to format expected by Gemini: {category: [value1, value2, ...]}
        metadata_options = {
            category: [opt["value"] for opt in options]
            for category, options in grouped_options.items()
        }
        logger.info(f"Loaded {sum(len(v) for v in metadata_options.values())} metadata options from {len(metadata_options)} categories")
    except Exception as e:
        logger.warning(f"Failed to load metadata options from database: {e}. Continuing without constraints.")
    
    # Get user ID from JWT claims (Better Auth uses 'sub' as user ID)
    user_id = None
    if hasattr(http_request.state, 'user') and http_request.state.user:
        user_claims = http_request.state.user
        # Better Auth typically uses 'sub' for user ID, but also check 'user_id' or 'id'
        user_id = user_claims.get('sub') or user_claims.get('user_id') or user_claims.get('id')
        if user_id:
            logger.debug(f"Extracting metadata for user: {user_id}")
    
    # Extract metadata using unified service (includes all metadata fields)
    logger.info(f"Extracting metadata from {file.filename} (type: {file_type.value}, user: {user_id or 'anonymous'})")
    pages, metadata, errors, detected_file_type, processing_method = (
        document_service.extract_metadata_from_document(
            file_data, file.filename, use_gemini=use_gemini, metadata_options=metadata_options, user_id=user_id
        )
    )
    
    # Return response
    return ExtractMetadataResponse(
        filename=file.filename,
        file_type=detected_file_type.value if detected_file_type else "unknown",
        processing_method=processing_method.value if processing_method else "unknown",
        use_gemini=use_gemini,
        pages=pages,
        combined_text="",  # Not implemented in this version
        metadata=metadata,
        errors=errors,
        description_job_id=None,  # No background job
    )


@app.post("/generate-description")
async def generate_description(
    http_request: Request,
    file: UploadFile = File(...)
) -> Dict[str, Any]:
    """
    Generate document description by analyzing the uploaded document.
    
    Supports: PDF, PPTX, DOCX, XLSX, TXT
    Gemini usage is automatically determined based on file type:
    - PDF/PPTX: Always uses Gemini Vision for image analysis
    - DOCX/XLSX/TXT: Uses text extraction (no Gemini for description)
    
    Args:
        file: The uploaded file
        
    Returns:
        Generated description and processing metadata
    """
    # Validate file
    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename is required")
    
    # Detect file type
    file_type, error = document_service.detect_file_type(file.filename)
    if error:
        raise HTTPException(status_code=415, detail=error)
    
    # Auto-detect whether to use Gemini based on file type
    use_gemini = document_service.should_use_gemini_by_default(file_type)
    
    # Read file data
    try:
        file_data = await file.read()
    except Exception as e:
        logger.exception("Failed to read uploaded file: %s", file.filename)
        raise HTTPException(
            status_code=400,
            detail=f"Failed to read uploaded file: {str(e)}"
        )
    
    # Get user ID from JWT claims (Better Auth uses 'sub' as user ID)
    user_id = None
    if hasattr(http_request.state, 'user') and http_request.state.user:
        user_claims = http_request.state.user
        # Better Auth typically uses 'sub' for user ID, but also check 'user_id' or 'id'
        user_id = user_claims.get('sub') or user_claims.get('user_id') or user_claims.get('id')
        if user_id:
            logger.debug(f"Generating description for user: {user_id}")
    
    logger.info(
        "Starting description generation for: %s (type: %s, use_gemini: %s, user: %s)",
        file.filename,
        file_type.value,
        use_gemini,
        user_id or "anonymous",
    )
    
    try:
        # Generate description using unified service
        description, error, detected_file_type, processing_method = (
            document_service.generate_document_description(
                file_data, file.filename, use_gemini=use_gemini, user_id=user_id
            )
        )
        
        if description:
            response_data = {
                "description": description,
                "success": True,
                "file_type": detected_file_type.value if detected_file_type else "unknown",
                "processing_method": processing_method.value if processing_method else "unknown",
                "use_gemini": use_gemini,
            }
            
            if error:
                # Return description with warnings if we have one
                logger.warning(
                    "Description generated with warnings for %s: %s",
                    file.filename,
                    error,
                )
                response_data["warnings"] = [error]
            else:
                logger.info("Description generated successfully (%d chars)", len(description))
            
            return response_data
        
        # No description produced
        logger.error("Description generation failed: %s", error or "Unknown error")
        raise HTTPException(
            status_code=500,
            detail=f"Description generation failed: {error or 'unknown error'}",
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Unexpected error in description generation")
        raise HTTPException(status_code=500, detail=f"Unexpected error: {str(e)}")


@app.post("/anonymize", response_model=AnonymizeResponse)
async def anonymize_text(request: AnonymizeRequest) -> AnonymizeResponse:
    """
    Anonymize text content using Gemini AI with user-specified jargons and category.
    
    Args:
        request: Anonymization request with content, category, and jargon replacements
        
    Returns:
        Anonymized content
    """
    try:
        jargon_replacements = [
            j
            for j in request.jargons
            if j.jargon.strip() and j.replacement.strip()
        ]
        
        anonymized_content, error = anonymize_content(
            content=request.content,
            client_category=request.client_category,
            company_name=request.company_name,
            jargons=jargon_replacements,
            document_description=request.document_description,
        )
        
        logger.debug(
            "anonymized_content type=%s length=%s",
            type(anonymized_content),
            len(anonymized_content) if anonymized_content else 0,
        )
        if error:
            logger.debug("Error details: %s", error)
        
        if error:
            return AnonymizeResponse(
                anonymized_content=request.content,
                success=False,
                errors=[error],
            )
        
        return AnonymizeResponse(
            anonymized_content=anonymized_content,
            success=True,
            errors=[],
        )
        
    except Exception as e:
        logger.exception("Anonymization failed")
        return AnonymizeResponse(
            anonymized_content=request.content,
            success=False,
            errors=[f"Anonymization failed: {str(e)}"],
        )


@app.post("/submit-document", response_model=DocumentSubmitResponse)
async def submit_document(
    request: DocumentSubmitRequest,
    http_request: Request,
    doc_repo: DocumentRepository = Depends(get_document_repository),
    chunk_repo: ChunkRepository = Depends(get_chunk_repository),
) -> DocumentSubmitResponse:
    """
    Submit a complete document with metadata and anonymized content.
    The anonymized text will be converted to embeddings and stored in the database.
    
    Args:
        request: Document submission request with all metadata and content
        http_request: HTTP request object to access user information
        doc_repo: Document repository
        chunk_repo: Chunk repository
        
    Returns:
        Submission result with document ID
    """
    from api.schemas.document import DocumentCreate
    from api.services.chunking_service import chunking_service
    from api.services.embedding_service import embedding_service
    
    try:
        # Validate required fields
        if not request.file_name:
            return DocumentSubmitResponse(
                success=False,
                message="File name is required",
                errors=["file_name is required"],
            )
        
        if not request.anonymized_text or not request.anonymized_text.strip():
            return DocumentSubmitResponse(
                success=False,
                message="Anonymized text is required",
                errors=["anonymized_text is required"],
            )
        
        # Get user ID from JWT claims (Better Auth uses 'sub' as user ID)
        user_id = None
        if hasattr(http_request.state, 'user') and http_request.state.user:
            user_claims = http_request.state.user
            # Better Auth typically uses 'sub' for user ID, but also check 'user_id' or 'id'
            user_id = user_claims.get('sub') or user_claims.get('user_id') or user_claims.get('id')
            if user_id:
                logger.debug(f"Document submission by user: {user_id}")
        
        logger.info(f"Submitting document: {request.file_name}")
        
        # Chunk the anonymized text and get token count
        chunks, total_tokens = chunking_service.chunk_text(
            text=request.anonymized_text,
            metadata={
                "file_name": request.file_name,
                "file_type": request.file_type,
            },
        )
        
        # Fallback if chunking returns empty
        if not chunks:
            chunks = [
                {
                    "chunk_index": 0,
                    "text": request.anonymized_text,
                    "enriched_text": request.anonymized_text,
                    "metadata": {},
                }
            ]
            # Estimate tokens for fallback case (rough estimate: 1 token ≈ 4 characters)
            if total_tokens == 0:
                total_tokens = len(request.anonymized_text) // 4
        
        # Create document with token count and user ID
        document_data = DocumentCreate(
            file_name=request.file_name,
            file_type=request.file_type,
            file_size=request.file_size,
            processing_method=request.processing_method,
            anonymized_title=request.anonymized_title,
            year_of_study=request.year_of_study,
            study_region=request.study_region,
            company_name=request.company_name,
            client_categories=request.client_categories,
            study_types=request.study_types,
            research_methodologies=request.research_methodologies,
            consumer_segments=request.consumer_segments,
            miscellaneous_tags=request.miscellaneous_tags,
            anonymized_text=request.anonymized_text,
            document_description=request.document_description,
            jargons=request.jargons,
            token_count=total_tokens,
            created_by=user_id,
        )
        
        document = await doc_repo.create(document_data)
        
        # Generate embeddings for all chunks in batch
        chunk_texts = [chunk["enriched_text"] for chunk in chunks]
        embeddings = embedding_service.generate_embeddings_batch(chunk_texts)
        
        # Create chunks with embeddings
        from api.schemas.chunk import ChunkCreate
        
        chunk_creates = [
            ChunkCreate(
                document_id=document.id,
                chunk_index=idx,
                chunk_text=chunk["text"],
                enriched_text=chunk["enriched_text"],
                embedding=embedding,
            )
            for idx, (chunk, embedding) in enumerate(zip(chunks, embeddings))
        ]
        
        await chunk_repo.create_many(chunk_creates)
        
        # Update document chunk count
        await doc_repo.update_chunk_count(document.id, len(chunks))
        
        logger.info(f"✓ Document stored successfully with ID: {document.id} (tokens: {total_tokens}, created_by: {user_id})")
        return DocumentSubmitResponse(
            success=True,
            document_id=document.id,
            message=f"Document stored successfully with ID: {document.id}",
            errors=[],
        )
        
    except Exception as e:
        logger.exception("Error submitting document")
        return DocumentSubmitResponse(
            success=False,
            message="Internal server error",
            errors=[str(e)],
        )


@app.post("/search-documents", response_model=DocumentSearchResponse)
async def search_documents(
    request: DocumentSearchRequest,
    db: AsyncSession = Depends(get_db),
) -> DocumentSearchResponse:
    """
    Search documents using intelligent query routing (full context or vector search).
    Automatically routes based on token count and user preference.
    
    Query routing:
    - Full context: Uses complete document content when token count < 150k and use_full_context is enabled
    - Vector search: Uses similarity search for larger document sets or when full context is disabled
    
    Args:
        request: Search request with query text, optional metadata filters, and use_full_context flag
        
    Returns:
        Search results with AI-generated response
    """
    from api.services.embedding_service import EmbeddingService
    from api.services.query_engine_service import RouterQueryEngine
    
    try:
        if not request.query or not request.query.strip():
            return DocumentSearchResponse(
                success=False,
                results=[],
                total=0,
                errors=["Query is required"],
            )
        
        logger.info(f"Searching documents with query: {request.query[:100]}...")
        
        # Get combined filters
        filters = request.get_filters()
        # Add use_full_context flag to filters
        filters['use_full_context'] = request.use_full_context
        logger.info(f"Applying filters: {filters}")
        logger.info(f"Use full context: {request.use_full_context}")
        
        # Initialize services with async session
        embedding_service = EmbeddingService()
        router_engine = RouterQueryEngine(embedding_service, db)
        
        # Get conversation history if provided
        conversation_history = request.conversation_history
        if conversation_history:
            logger.info(
                f"Using conversation history with {len(conversation_history)} messages "
                f"(conversation_id: {request.conversation_id or 'none'})"
            )
        
        # Execute query with timeout
        result = await asyncio.wait_for(
            router_engine.query(request.query, filters, conversation_history),
            timeout=30.0,  # 30 second timeout
        )
        
        # Format response - both full_context and vector search return results in same format
        document_results = []
        for item in result.get("results", []):
            document_results.append(
                DocumentSearchResult(
                    id=item.get("chunk_id", ""),
                    file_name=item.get("file_name", ""),
                    anonymized_title=item.get("anonymized_title"),
                    client_categories=item.get("client_categories"),
                    study_types=item.get("study_types"),
                    research_methodologies=item.get("research_methodologies"),
                    consumer_segments=item.get("consumer_segments"),
                    miscellaneous_tags=item.get("miscellaneous_tags"),
                    year_of_study=item.get("year_of_study"),
                    study_region=item.get("study_region"),
                    similarity_score=item.get("similarity", 0.0),
                    snippet=item.get("enriched_text", ""),
                    created_at=datetime.now().isoformat(),
                    matching_chunks=None,
                )
            )
        
        return DocumentSearchResponse(
            success=True,
            results=document_results,
            total=result.get("total_results", 0),
            ai_response=result.get("ai_response"),
            query_type=result.get("query_type"),
            errors=[],
        )
        
    except asyncio.TimeoutError:
        logger.error("Document search timed out after 30 seconds")
        return DocumentSearchResponse(
            success=False,
            results=[],
            total=0,
            errors=["Search request timed out. Please try again with a simpler query."],
        )
    except Exception as e:
        logger.exception("Error searching documents")
        return DocumentSearchResponse(
            success=False,
            results=[],
            total=0,
            errors=[str(e)],
        )


@app.get("/documents")
async def get_all_documents(
    limit: int = 1000,
    skip: int = 0,
    doc_repo: DocumentRepository = Depends(get_document_repository),
) -> Dict[str, Any]:
    """
    Get all documents with their metadata for filtering.
    
    Args:
        limit: Maximum number of documents to return (default 1000)
        skip: Number of documents to skip (default 0)
        doc_repo: Document repository
        
    Returns:
        List of all documents with metadata
    """
    try:
        # Fetch documents with pagination
        documents = await doc_repo.get_all(skip=skip, limit=limit)
        
        logger.info(f"Fetched {len(documents)} documents for filter dialog")
        
        # Convert to response format
        document_list = [
            {
                "id": str(doc.id),
                "file_name": doc.file_name,
                "anonymized_title": doc.anonymized_title,
                "year_of_study": doc.year_of_study,
                "study_region": doc.study_region,
                "client_categories": doc.client_categories or [],
                "study_types": doc.study_types or [],
                "research_methodologies": doc.research_methodologies or [],
                "consumer_segments": doc.consumer_segments or [],
                "miscellaneous_tags": doc.miscellaneous_tags or [],
                "status": doc.status,
                "created_at": doc.created_at.isoformat() if doc.created_at else None,
            }
            for doc in documents
        ]
        
        return {
            "success": True,
            "documents": document_list,
            "total": len(document_list),
        }
    except Exception as e:
        logger.exception("Error fetching all documents")
        return {
            "success": False,
            "documents": [],
            "total": 0,
            "errors": [str(e)],
        }


@app.get("/metadata-options", response_model=MetadataOptionsResponse)
async def get_metadata_options(
    metadata_repo: MetadataRepository = Depends(get_metadata_repository),
    db: AsyncSession = Depends(get_db),
) -> MetadataOptionsResponse:
    """
    Get all active metadata options grouped by category.
    
    Args:
        metadata_repo: Metadata repository
        db: Database session
        
    Returns:
        Metadata options grouped by category
    """
    try:
        options = await metadata_repo.get_all_grouped(active_only=True)
        
        # Also fetch unique study regions from documents
        from sqlalchemy import select, text
        
        from api.db.models import Document
        
        stmt = select(Document.study_region).distinct().where(
            Document.study_region.isnot(None), Document.study_region != ""
        )
        result = await db.execute(stmt)
        regions = [row[0] for row in result.fetchall()]
        
        # Convert region strings to MetadataOptionItem format
        options["study_regions"] = [
            MetadataOptionItem(
                id=region,  # Use region as ID since not stored in metadata_options
                value=region,
                is_active=True
            )
            for region in regions
        ]
        
        return MetadataOptionsResponse(
            success=True,
            options=options,
            errors=[],
        )
    except Exception as e:
        logger.exception("Error fetching metadata options")
        return MetadataOptionsResponse(
            success=False,
            options={},
            errors=[str(e)],
        )


@app.get("/metadata-options/{category}")
async def get_metadata_options_by_category(
    category: str,
    metadata_repo: MetadataRepository = Depends(get_metadata_repository),
) -> Dict[str, Any]:
    """
    Get metadata options for a specific category.
    
    Args:
        category: Option category
        metadata_repo: Metadata repository
        
    Returns:
        Options for the specified category
    """
    try:
        options = await metadata_repo.get_by_category(category, active_only=True)
        
        return {
            "success": True,
            "category": category,
            "options": [opt.value for opt in options],
            "errors": [],
        }
    except Exception as e:
        logger.exception(f"Error fetching options for category: {category}")
        return {
            "success": False,
            "category": category,
            "options": [],
            "errors": [str(e)],
        }


@app.post("/metadata-options", response_model=MetadataOptionResponseWrapper)
async def create_metadata_option(
    request: CreateMetadataOptionRequest,
    metadata_repo: MetadataRepository = Depends(get_metadata_repository),
) -> MetadataOptionResponseWrapper:
    """
    Create a new metadata option.
    
    Args:
        request: Metadata option creation request
        metadata_repo: Metadata repository
        
    Returns:
        Created metadata option
    """
    try:
        option = await metadata_repo.create(
            category=request.category,
            value=request.value,
        )
        
        from api.schemas.metadata import MetadataOptionResponse
        
        return MetadataOptionResponseWrapper(
            success=True,
            option=MetadataOptionResponse.model_validate(option),
            message="Metadata option created successfully",
            errors=[],
        )
    except ValueError as e:
        logger.warning(f"Validation error creating metadata option: {e}")
        return MetadataOptionResponseWrapper(
            success=False,
            option=None,
            message=str(e),
            errors=[str(e)],
        )
    except Exception as e:
        logger.exception("Error creating metadata option")
        return MetadataOptionResponseWrapper(
            success=False,
            option=None,
            message="Failed to create metadata option",
            errors=[str(e)],
        )


@app.put("/metadata-options/{option_id}", response_model=MetadataOptionResponseWrapper)
async def update_metadata_option(
    option_id: UUID,
    request: UpdateMetadataOptionRequest,
    metadata_repo: MetadataRepository = Depends(get_metadata_repository),
) -> MetadataOptionResponseWrapper:
    """
    Update an existing metadata option.
    
    Args:
        option_id: Metadata option UUID
        request: Update request
        metadata_repo: Metadata repository
        
    Returns:
        Updated metadata option
    """
    try:
        option = await metadata_repo.update(option_id, request)
        
        if not option:
            return MetadataOptionResponseWrapper(
                success=False,
                option=None,
                message="Metadata option not found",
                errors=["Option not found"],
            )
        
        from api.schemas.metadata import MetadataOptionResponse
        
        return MetadataOptionResponseWrapper(
            success=True,
            option=MetadataOptionResponse.model_validate(option),
            message="Metadata option updated successfully",
            errors=[],
        )
    except ValueError as e:
        logger.warning(f"Validation error updating metadata option: {e}")
        return MetadataOptionResponseWrapper(
            success=False,
            option=None,
            message=str(e),
            errors=[str(e)],
        )
    except Exception as e:
        logger.exception(f"Error updating metadata option: {option_id}")
        return MetadataOptionResponseWrapper(
            success=False,
            option=None,
            message="Failed to update metadata option",
            errors=[str(e)],
        )


@app.delete("/metadata-options/{option_id}", response_model=MetadataOptionResponseWrapper)
async def delete_metadata_option(
    option_id: UUID,
    metadata_repo: MetadataRepository = Depends(get_metadata_repository),
) -> MetadataOptionResponseWrapper:
    """
    Delete (soft delete) a metadata option.
    
    Args:
        option_id: Metadata option UUID
        metadata_repo: Metadata repository
        
    Returns:
        Deletion result
    """
    try:
        success = await metadata_repo.delete(option_id)
        
        if not success:
            return MetadataOptionResponseWrapper(
                success=False,
                option=None,
                message="Metadata option not found",
                errors=["Option not found"],
            )
        
        return MetadataOptionResponseWrapper(
            success=True,
            option=None,
            message="Metadata option deleted successfully",
            errors=[],
        )
    except ValueError as e:
        logger.warning(f"Validation error deleting metadata option: {e}")
        return MetadataOptionResponseWrapper(
            success=False,
            option=None,
            message=str(e),
            errors=[str(e)],
        )
    except Exception as e:
        logger.exception(f"Error deleting metadata option: {option_id}")
        return MetadataOptionResponseWrapper(
            success=False,
            option=None,
            message="Failed to delete metadata option",
            errors=[str(e)],
        )


@app.get("/")
async def root():
    """Root endpoint with API information."""
    return {
        "message": f"{settings.API_TITLE} API",
        "version": settings.API_VERSION,
        "endpoints": {
            "health": "/health",
            "docs": "/docs",
            "extract": "/extract-metadata",
            "anonymize": "/anonymize",
            "generate_description": "/generate-description",
            "submit_document": "/submit-document",
            "search_documents": "/search-documents",
            "documents": "/documents",
            "metadata_options": "/metadata-options",
        },
    }


if __name__ == "__main__":
    import uvicorn
    
    uvicorn.run(
        "api.index:app",
        host="0.0.0.0",
        port=settings.PORT,
        reload=True,
    )

