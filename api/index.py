from typing import Dict
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .models import ExtractMetadataResponse, AnonymizeRequest, AnonymizeResponse, JargonReplacement
from .services.pdf_service import PDFService
from .services.gemini_service import anonymize_content



# Initialize FastAPI app
app = FastAPI(title=settings.API_TITLE, version=settings.API_VERSION)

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
async def generate_description(file: UploadFile = File(...)) -> Dict[str, str]:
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
        raise HTTPException(
            status_code=400, 
            detail=f"Failed to read uploaded file: {str(e)}"
        )
    
    print(f"📄 Starting description generation for: {file.filename}")
    
    try:
        # Generate description using ALL pages from PDF
        description, error = pdf_service.generate_document_description(pdf_data, file.filename)
        
        if error:
            print(f"❌ Description generation failed: {error}")
            raise HTTPException(status_code=500, detail=f"Description generation failed: {error}")
        
        print(f"✅ Description generated successfully ({len(description)} characters)")
        return {
            "description": description,
            "success": "true"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Unexpected error in description generation: {e}")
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
        print(f"🔍 Debug - anonymized_content type: {type(anonymized_content)}")
        print(f"🔍 Debug - anonymized_content length: {len(anonymized_content) if anonymized_content else 0}")
        print(f"🔍 Debug - anonymized_content preview: {str(anonymized_content)[:100]}...")
        print(f"🔍 Debug - error: {error}")
        if error:
            print(f"🔍 Debug - Error details: {error}")
        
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