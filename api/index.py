from typing import Dict
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .models import ExtractMetadataResponse
from .services.pdf_service import PDFService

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
    
    # Return response
    return ExtractMetadataResponse(
        filename=file.filename,
        pages=pages,
        combined_text="",  # Not implemented in this version
        metadata=metadata,
        errors=errors
    )


@app.get("/")
def root():
    """Root endpoint with API information."""
    return {
        "message": f"{settings.API_TITLE} API",
        "version": settings.API_VERSION,
        "endpoints": {
            "health": "/health",
            "extract": "/extract-metadata"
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