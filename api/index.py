from typing import Dict, Any
import logging
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .models import ExtractMetadataResponse, AnonymizeRequest, AnonymizeResponse, JargonReplacement
from .services.pdf_service import PDFService
from .services.gemini_service import anonymize_content



# Initialize FastAPI app
app = FastAPI(title=settings.API_TITLE, version=settings.API_VERSION)

# Logger
logger = logging.getLogger(__name__)

# Configure CORS
allowed_origins = [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize services
pdf_service = PDFService()


@app.get("/health")
def health() -> Dict[str, str]:
    """Health check endpoint."""
    return {"status": "ok", "version": settings.API_VERSION}


@app.post("/extract-metadata", response_model=ExtractMetadataResponse)
async def extract_metadata(file: UploadFile = File(...)) -> ExtractMetadataResponse:
    """Extract metadata from PDF using Gemini vision model."""
    
    # Validate file
    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename is required")
    
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=415, 
            detail="Only PDF files are supported"
        )
    
    # Read PDF data
    try:
        pdf_data = await file.read()
    except Exception as e:
        logger.exception("Failed to read uploaded file: %s", file.filename)
        raise HTTPException(
            status_code=400, 
            detail=f"Failed to read uploaded file: {str(e)}"
        )
    
    # Extract metadata using service
    pages, metadata, errors = pdf_service.extract_metadata_from_pdf(pdf_data, file.filename)
    
    # Return response without background job
    return ExtractMetadataResponse(
        filename=file.filename,
        pages=pages,
        combined_text="",  # Not implemented in this version
        metadata=metadata,
        errors=errors,
        description_job_id=None  # No background job
    )


@app.post("/generate-description")
async def generate_description(file: UploadFile = File(...)) -> Dict[str, Any]:
    """Generate document description by analyzing ALL pages of the uploaded PDF."""
    
    # Validate file
    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename is required")
    
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=415, 
            detail="Only PDF files are supported"
        )
    
    # Read PDF data
    try:
        pdf_data = await file.read()
    except Exception as e:
        logger.exception("Failed to read uploaded file: %s", file.filename)
        raise HTTPException(
            status_code=400, 
            detail=f"Failed to read uploaded file: {str(e)}"
        )
    
    logger.info("Starting description generation for: %s", file.filename)
    
    try:
        # Generate description using ALL pages from PDF
        description, error = pdf_service.generate_document_description(pdf_data, file.filename)
        
        if description:
            if error:
                # Return description with warnings if we have one
                logger.warning("Description generated with warnings for %s: %s", file.filename, error)
                return {
                    "description": description,
                    "success": True,
                    "warnings": [error],
                }
            logger.info("Description generated successfully (%d chars)", len(description))
            return {
                "description": description,
                "success": True,
            }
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
            "generate_description": "/generate-description"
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