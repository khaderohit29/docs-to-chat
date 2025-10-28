from typing import Dict, Any
import logging
from datetime import datetime
from fastapi import FastAPI, HTTPException, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from .config import settings
from .models import (
    ExtractMetadataResponse, 
    AnonymizeRequest, 
    AnonymizeResponse, 
    JargonReplacement,
    DocumentSubmitRequest,
    DocumentSubmitResponse,
    DocumentSearchRequest,
    DocumentSearchResponse,
    DocumentSearchResult,
    MetadataOptionsResponse,
    CreateMetadataOptionRequest,
    UpdateMetadataOptionRequest,
    MetadataOptionResponse
)
from .services.document_service import DocumentService
from .services.gemini_service import anonymize_content
from .database import get_db_pool, close_db_pool
from .services.document_store_service import document_store_service
from .services.metadata_service import metadata_service



# Logger
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage application lifespan - startup and shutdown"""
    # Startup
    logger.info("Starting up application...")
    try:
        # Initialize database connection pool
        await get_db_pool()
        logger.info("Database connection pool initialized")
    except Exception as e:
        logger.error(f"Failed to initialize database: {e}")
    
    yield
    
    # Shutdown
    logger.info("Shutting down application...")
    await close_db_pool()
    logger.info("Database connection pool closed")


# Initialize FastAPI app
app = FastAPI(
    title=settings.API_TITLE, 
    version=settings.API_VERSION,
    lifespan=lifespan
)

# Configure CORS with optimizations
allowed_origins = [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    max_age=3600,  # Cache preflight requests for 1 hour
)

# Initialize services
document_service = DocumentService()


@app.get("/health")
def health() -> Dict[str, str]:
    """Health check endpoint."""
    return {"status": "ok", "version": settings.API_VERSION}


@app.post("/extract-metadata", response_model=ExtractMetadataResponse)
async def extract_metadata(
    file: UploadFile = File(...)
) -> ExtractMetadataResponse:
    """
    Extract metadata from various document types (PDF, PPTX, DOCX, XLSX, TXT).
    Gemini usage is automatically determined based on file type:
    - PDF/PPTX: Always uses Gemini Vision
    - DOCX/XLSX/TXT: Uses text extraction with Gemini for metadata
    
    Args:
        file: The uploaded file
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
    
    # Extract metadata using unified service
    pages, metadata, errors, detected_file_type, processing_method = document_service.extract_metadata_from_document(
        file_data, file.filename, use_gemini=use_gemini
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
        description_job_id=None  # No background job
    )


@app.post("/generate-description")
async def generate_description(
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
    
    logger.info("Starting description generation for: %s (type: %s, use_gemini: %s)", 
                file.filename, file_type.value, use_gemini)
    
    try:
        # Generate description using unified service
        description, error, detected_file_type, processing_method = document_service.generate_document_description(
            file_data, file.filename, use_gemini=use_gemini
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
                logger.warning("Description generated with warnings for %s: %s", file.filename, error)
                response_data["warnings"] = [error]
            else:
                logger.info("Description generated successfully (%d chars)", len(description))
            
            return response_data
            
        # No description produced
        logger.error("Description generation failed: %s", error or "Unknown error")
        raise HTTPException(status_code=500, detail=f"Description generation failed: {error or 'unknown error'}")
        
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Unexpected error in description generation")
        raise HTTPException(status_code=500, detail=f"Unexpected error: {str(e)}")
    
    
@app.post("/anonymize", response_model=AnonymizeResponse)
async def anonymize_text(request: AnonymizeRequest) -> AnonymizeResponse:
    """Anonymize text content using Gemini AI with user-specified jargons and category."""
    
   
    try:
        jargon_replacements = [
            JargonReplacement(jargon=j.jargon, replacement=j.replacement) 
            for j in request.jargons 
            if j.jargon.strip() and j.replacement.strip()
        ]
        
        anonymized_content, error = anonymize_content(
            content=request.content,
            client_category=request.client_category,
            jargons=jargon_replacements,
            document_description=request.document_description
        )
        
        # Debug logging
        logger.debug("anonymized_content type=%s length=%s preview=%s", type(anonymized_content), len(anonymized_content) if anonymized_content else 0, str(anonymized_content)[:100])
        if error:
            logger.debug("Error details: %s", error)
        
        if error:
            return AnonymizeResponse(
                anonymized_content=request.content, 
                success=False,
                errors=[error]
            )
        
        return AnonymizeResponse(
            anonymized_content=anonymized_content,
            success=True,
            errors=[]
        )
        
    except Exception as e:
        logger.exception("Anonymization failed")
        return AnonymizeResponse(
            anonymized_content=request.content,
            success=False,
            errors=[f"Anonymization failed: {str(e)}"]
        )



@app.post("/submit-document", response_model=DocumentSubmitResponse)
async def submit_document(request: DocumentSubmitRequest) -> DocumentSubmitResponse:
    """
    Submit a complete document with metadata and anonymized content.
    The anonymized text will be converted to embeddings and stored in the database.
    
    Args:
        request: Document submission request with all metadata and content
    """
    try:
        # Validate required fields
        if not request.file_name:
            return DocumentSubmitResponse(
                success=False,
                message="File name is required",
                errors=["file_name is required"]
            )
        
        if not request.anonymized_text or not request.anonymized_text.strip():
            return DocumentSubmitResponse(
                success=False,
                message="Anonymized text is required",
                errors=["anonymized_text is required"]
            )
        
        logger.info(f"Submitting document: {request.file_name}")
        
        # Get database pool
        db_pool = await get_db_pool()
        
        # Store document with embedding
        result = await document_store_service.store_document(request, db_pool)
        
        if result.get("success"):
            logger.info(f"Document stored successfully with ID: {result['document_id']}")
            return DocumentSubmitResponse(
                success=True,
                document_id=result["document_id"],
                message=f"Document stored successfully with ID: {result['document_id']}",
                errors=[]
            )
        else:
            logger.error(f"Failed to store document: {result.get('error')}")
            return DocumentSubmitResponse(
                success=False,
                message="Failed to store document",
                errors=[result.get("error", "Unknown error")]
            )
            
    except Exception as e:
        logger.exception("Error submitting document")
        return DocumentSubmitResponse(
            success=False,
            message="Internal server error",
            errors=[str(e)]
        )


@app.post("/search-documents", response_model=DocumentSearchResponse)
async def search_documents(request: DocumentSearchRequest) -> DocumentSearchResponse:
    """
    Search documents using intelligent query routing (vector search or SQL queries).
    Automatically detects query intent and applies metadata filters.
    
    Supported query types:
    - Vector search: "What are the key findings about consumer behavior?"
    - SQL/Count queries: "How many research studies were done in 2015-2018 in India?"
    
    Args:
        request: Search request with query text and optional metadata filters
    """
    import asyncio
    from .services.query_engine_service import RouterQueryEngine
    from .services.embedding_service import EmbeddingService
    
    try:
        if not request.query or not request.query.strip():
            return DocumentSearchResponse(
                success=False,
                results=[],
                total=0,
                errors=["Query is required"]
            )
        
        logger.info(f"Searching documents with query: {request.query[:100]}...")
        
        # Get combined filters
        filters = request.get_filters()
        logger.info(f"Applying filters: {filters}")
        
        # Initialize services
        embedding_service = EmbeddingService()
        router_engine = RouterQueryEngine(embedding_service)
        
        # Execute query with timeout
        loop = asyncio.get_event_loop()
        result = await asyncio.wait_for(
            loop.run_in_executor(
                None,
                router_engine.query,
                request.query,
                filters
            ),
            timeout=30.0  # 30 second timeout
        )
        
        # Format response based on query type
        if result.get('query_type') == 'sql':
            # SQL query - return formatted response
            return DocumentSearchResponse(
                success=True,
                results=[],  # SQL queries don't return document results
                total=result.get('total_count', 0),
                ai_response=result.get('ai_response'),
                errors=[]
            )
        else:
            # Vector search - format document results
            document_results = []
            for item in result.get('results', []):
                document_results.append(DocumentSearchResult(
                    id=item.get('chunk_id', ''),
                    file_name=item.get('file_name', ''),
                    anonymized_title=item.get('anonymized_title'),
                    client_categories=item.get('client_categories'),
                    study_types=item.get('study_types'),
                    research_methodologies=item.get('research_methodologies'),
                    consumer_segments=item.get('consumer_segments'),
                    miscellaneous_tags=item.get('miscellaneous_tags'),
                    year_of_study=item.get('year_of_study'),
                    study_region=item.get('study_region'),
                    similarity_score=item.get('similarity', 0.0),
                    snippet=item.get('enriched_text', '')[:500],
                    created_at=datetime.now().isoformat(),
                    matching_chunks=None
                ))
            
            return DocumentSearchResponse(
                success=True,
                results=document_results,
                total=result.get('total_results', 0),
                ai_response=result.get('ai_response'),
                errors=[]
            )
        
    except asyncio.TimeoutError:
        logger.error("Document search timed out after 30 seconds")
        return DocumentSearchResponse(
            success=False,
            results=[],
            total=0,
            errors=["Search request timed out. Please try again with a simpler query."]
        )
    except Exception as e:
        logger.exception("Error searching documents")
        return DocumentSearchResponse(
            success=False,
            results=[],
            total=0,
            errors=[str(e)]
        )


@app.get("/metadata-options", response_model=MetadataOptionsResponse)
async def get_metadata_options() -> MetadataOptionsResponse:
    """
    Get all active metadata options grouped by category.
    """
    try:
        db_pool = await get_db_pool()
        options = await metadata_service.get_all_options(db_pool)
        
        # Also fetch unique study regions from documents
        async with db_pool.connection() as conn:
            async with conn.cursor() as cur:
                await cur.execute("""
                    SELECT DISTINCT study_region 
                    FROM documents 
                    WHERE study_region IS NOT NULL AND study_region != ''
                    ORDER BY study_region
                """)
                regions = [row[0] for row in await cur.fetchall()]
        
        # Add study regions to options
        options['study_regions'] = regions
        
        return MetadataOptionsResponse(
            success=True,
            options=options,
            errors=[]
        )
    except Exception as e:
        logger.exception("Error fetching metadata options")
        return MetadataOptionsResponse(
            success=False,
            options={},
            errors=[str(e)]
        )


@app.get("/metadata-options/{category}")
async def get_metadata_options_by_category(category: str) -> Dict[str, Any]:
    """
    Get metadata options for a specific category.
    """
    try:
        db_pool = await get_db_pool()
        options = await metadata_service.get_options_by_category(category, db_pool)
        
        return {
            "success": True,
            "category": category,
            "options": options,
            "errors": []
        }
    except Exception as e:
        logger.exception(f"Error fetching options for category: {category}")
        return {
            "success": False,
            "category": category,
            "options": [],
            "errors": [str(e)]
        }




@app.post("/metadata-options", response_model=MetadataOptionResponse)
async def create_metadata_option(request: CreateMetadataOptionRequest) -> MetadataOptionResponse:
    """
    Create a new metadata option.
    """
    try:
        db_pool = await get_db_pool()
        option = await metadata_service.create_option(
            category=request.category,
            value=request.value,
            db_pool=db_pool
        )
        
        return MetadataOptionResponse(
            success=True,
            option=option,
            message="Metadata option created successfully",
            errors=[]
        )
    except ValueError as e:
        logger.warning(f"Validation error creating metadata option: {e}")
        return MetadataOptionResponse(
            success=False,
            option=None,
            message=str(e),
            errors=[str(e)]
        )
    except Exception as e:
        logger.exception("Error creating metadata option")
        return MetadataOptionResponse(
            success=False,
            option=None,
            message="Failed to create metadata option",
            errors=[str(e)]
        )


@app.put("/metadata-options/{option_id}", response_model=MetadataOptionResponse)
async def update_metadata_option(
    option_id: str,
    request: UpdateMetadataOptionRequest
) -> MetadataOptionResponse:
    """
    Update an existing metadata option.
    """
    from uuid import UUID
    
    try:
        db_pool = await get_db_pool()
        option = await metadata_service.update_option(
            option_id=UUID(option_id),
            value=request.value,
            is_active=request.is_active,
            db_pool=db_pool
        )
        
        return MetadataOptionResponse(
            success=True,
            option=option,
            message="Metadata option updated successfully",
            errors=[]
        )
    except ValueError as e:
        logger.warning(f"Validation error updating metadata option: {e}")
        return MetadataOptionResponse(
            success=False,
            option=None,
            message=str(e),
            errors=[str(e)]
        )
    except Exception as e:
        logger.exception(f"Error updating metadata option: {option_id}")
        return MetadataOptionResponse(
            success=False,
            option=None,
            message="Failed to update metadata option",
            errors=[str(e)]
        )


@app.delete("/metadata-options/{option_id}", response_model=MetadataOptionResponse)
async def delete_metadata_option(option_id: str) -> MetadataOptionResponse:
    """
    Delete (soft delete) a metadata option.
    """
    from uuid import UUID
    
    try:
        db_pool = await get_db_pool()
        await metadata_service.delete_option(UUID(option_id), db_pool)
        
        return MetadataOptionResponse(
            success=True,
            option=None,
            message="Metadata option deleted successfully",
            errors=[]
        )
    except ValueError as e:
        logger.warning(f"Validation error deleting metadata option: {e}")
        return MetadataOptionResponse(
            success=False,
            option=None,
            message=str(e),
            errors=[str(e)]
        )
    except Exception as e:
        logger.exception(f"Error deleting metadata option: {option_id}")
        return MetadataOptionResponse(
            success=False,
            option=None,
            message="Failed to delete metadata option",
            errors=[str(e)]
        )


@app.get("/")
def root():
    """Root endpoint with API information."""
    return {
        "message": f"{settings.API_TITLE} API",
        "version": settings.API_VERSION,
        "endpoints": {
            "health": "/health",
            "extract": "/extract-metadata",
            "anonymize": "/anonymize",
            "generate_description": "/generate-description",
            "submit_document": "/submit-document",
            "search_documents": "/search-documents",
            "metadata_options": "/metadata-options"
        }
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "api.index:app",
        host="localhost",
        port=settings.PORT,
        reload=True
    )