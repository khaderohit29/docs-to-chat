import os
import io
import tempfile
from typing import List, Dict, Any, Optional
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

import fitz
from PIL import Image

try:
    from google import genai
    from google.genai import types
    GENAI_AVAILABLE = True
except ImportError:
    genai = None
    types = None
    GENAI_AVAILABLE = False

load_dotenv()
app = FastAPI(title="Quantum PDF Metadata Extractor", version="2.0.0")

cors_origins_env = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
allowed_origins = [o.strip() for o in cors_origins_env.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class PageResult(BaseModel):
    page_number: int
    description: str


class Metadata(BaseModel):
    title: Optional[str] = None
    region: Optional[str] = None
    year: Optional[str] = None
    company_name: Optional[str] = None
    company_category: Optional[str] = None


class ExtractMetadataResponse(BaseModel):
    filename: str
    pages: List[PageResult]
    combined_text: str
    metadata: Metadata
    errors: List[str] = []


def ensure_gemini_client():
    """Initialize and return Gemini client with proper error handling."""
    if not GENAI_AVAILABLE:
        raise RuntimeError(
            "Google GenAI package not available. Install with: pip install google-genai"
        )
    
    api_key = os.getenv("GOOGLE_API_KEY")
    if not api_key:
        raise RuntimeError(
            "GOOGLE_API_KEY environment variable is not set. "
            "Get your API key from: https://aistudio.google.com/app/apikey"
        )
    
    try:
        client = genai.Client(api_key=api_key)
        return client
    except Exception as e:
        raise RuntimeError(f"Failed to initialize Gemini client: {e}")


def resize_image(image: Image.Image, max_side_px: int = 1600) -> Image.Image:
    """Resize image to fit within max_side_px while maintaining aspect ratio."""
    width, height = image.size
    max_dimension = max(width, height)
    
    if max_dimension <= max_side_px:
        return image
    
    scale = max_side_px / max_dimension
    new_width = int(width * scale)
    new_height = int(height * scale)
    
    return image.resize((new_width, new_height), Image.LANCZOS)


def pdf_page_to_pil(page: fitz.Page, dpi: int = 200) -> Image.Image:
    """Convert PDF page to PIL Image with specified DPI."""
    zoom = dpi / 72.0
    mat = fitz.Matrix(zoom, zoom)
    pix = page.get_pixmap(matrix=mat, alpha=False)
    img_data = pix.tobytes("png")
    return Image.open(io.BytesIO(img_data))


def extract_pages_as_images(pdf_data: bytes, max_pages: int = 2) -> tuple[List[Image.Image], List[str]]:
    """Extract first N pages from PDF as PIL Images."""
    images = []
    errors = []
    
    try:
        doc = fitz.open(stream=pdf_data, filetype="pdf")
        total_pages = len(doc)
        pages_to_process = min(max_pages, total_pages)
        
        for i in range(pages_to_process):
            try:
                page = doc.load_page(i)
                pil_image = pdf_page_to_pil(page)
                # Resize to prevent issues with large images
                pil_image = resize_image(pil_image, max_side_px=1600)
                images.append(pil_image)
            except Exception as e:
                errors.append(f"Failed to process page {i+1}: {str(e)}")
        
        doc.close()
        
    except Exception as e:
        errors.append(f"Failed to open PDF: {str(e)}")
    
    return images, errors


def save_images_temporarily(images: List[Image.Image], filename_base: str) -> List[str]:
    """Save PIL Images to temporary files and return paths."""
    temp_paths = []
    
    for i, image in enumerate(images):
        with tempfile.NamedTemporaryFile(
            suffix=f"_{filename_base}_page_{i+1}.png", 
            delete=False
        ) as temp_file:
            image.save(temp_file.name, format="PNG")
            temp_paths.append(temp_file.name)
    
    return temp_paths


def cleanup_temp_files(file_paths: List[str]) -> None:
    """Clean up temporary files."""
    for path in file_paths:
        try:
            if os.path.exists(path):
                os.unlink(path)
        except Exception:
            print(f"Failed to delete temporary file: {path}")


def create_gemini_schema():
    """Create a Gemini-compatible schema for metadata extraction."""
    return {
        "type": "object",
        "properties": {
            "title": {
                "type": "string",
                "nullable": True,
                "description": "Main document/report title or prominent heading"
            },
            "region": {
                "type": "string", 
                "nullable": True,
                "description": "Country, market, or geographical region mentioned"
            },
            "year": {
                "type": "string",
                "nullable": True, 
                "description": "Four-digit year if clearly visible"
            },
            "company_name": {
                "type": "string",
                "nullable": True,
                "description": "Primary company or organization name"
            },
            "company_category": {
                "type": "string",
                "nullable": True,
                "enum": [
                    "FMCG", "Automotive", "Hospitality", "NGO", "Technology",
                    "Finance", "Healthcare", "Retail", "Energy", "Telecom"
                ],
                "description": "Derived company category from the allowed list"
            }
        },
        "required": []
    }


def extract_metadata_with_gemini(images: List[Image.Image]) -> tuple[Metadata, Optional[str]]:
    """Extract metadata from images using Gemini with structured output."""
    if not images:
        return Metadata(), "No images provided for metadata extraction"
    
    try:
        client = ensure_gemini_client()
    except Exception as e:
        return Metadata(), str(e)
    
    filename_base = "temp_pdf"
    temp_paths = save_images_temporarily(images, filename_base)
    
    try:
        contents = [
            """You are an expert analyst. Analyze the provided page images from a business/report PDF.
            Extract the following metadata and return it as JSON matching the provided schema exactly:
            
            - title: Main document/report title or prominent heading (string or null)
            - region: Country, market, or geographical region mentioned (string or null)
            - year: Four-digit year if clearly visible (string or null)
            - company_name: Primary company or organization name (string or null)
            - company_category: One of [FMCG, Automotive, Hospitality, NGO, Technology, Finance, Healthcare, Retail, Energy, Telecom] or null
            
            Rules:
            - If information is not clearly visible, set the field to null
            - Be precise and only extract what you can clearly see
            - Prioritize the most prominent/important information
            - Return valid JSON with the exact field names specified
            - Use null (not \"null\" string) for missing values"""
        ]
        
        for i, temp_path in enumerate(temp_paths):
            try:
                with open(temp_path, 'rb') as f:
                    img_bytes = f.read()
                
                contents.extend([
                    f"Image {i + 1}:", 
                    types.Part.from_bytes(
                        data=img_bytes,
                        mime_type='image/png'
                    )
                ])
            except Exception as e:
                return Metadata(), f"Failed to read image {i + 1}: {str(e)}"
        
        response = client.models.generate_content(
            model=os.getenv("GEMINI_MODEL", "gemini-2.5-flash"),
            contents=contents,
            config={
                'response_mime_type': 'application/json',
                'response_schema': create_gemini_schema(),
            }
        )
        
        if response.text:
            try:
                json_data = response.text
                if isinstance(json_data, str):
                    import json
                    parsed_data = json.loads(json_data)
                else:
                    parsed_data = json_data
                
                return Metadata(**parsed_data), None
            except Exception as e:
                return Metadata(), f"Failed to parse Gemini response: {e}"
        
        candidates = getattr(response, "candidates", [])
        for candidate in candidates:
            content = getattr(candidate, "content", None)
            if content:
                parts = getattr(content, "parts", [])
                for part in parts:
                    part_text = getattr(part, "text", "")
                    if part_text:
                        try:
                            import json
                            parsed_data = json.loads(part_text)
                            return Metadata(**parsed_data), None
                        except Exception as e:
                            return Metadata(), f"Failed to parse JSON from candidate: {e}"
        
        return Metadata(), "No valid JSON response received from Gemini"
        
    except Exception as e:
        return Metadata(), f"Gemini API error: {str(e)}"
    
    finally:
        cleanup_temp_files(temp_paths)


@app.get("/health")
def health() -> Dict[str, str]:
    """Health check endpoint."""
    return {"status": "ok", "version": "2.0.0"}


@app.post("/extract-metadata", response_model=ExtractMetadataResponse)
async def extract_metadata(
    file: UploadFile = File(...),
) -> ExtractMetadataResponse:
    """Extract metadata from PDF using Gemini vision model."""
    
    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename is required")
    
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=415, 
            detail="Only PDF files are supported"
        )
    
    errors = []
    pages = []
    
    try:
        pdf_data = await file.read()
    except Exception as e:
        raise HTTPException(
            status_code=400, 
            detail=f"Failed to read uploaded file: {str(e)}"
        )
    
    # Extract first two pages as images
    images, extraction_errors = extract_pages_as_images(pdf_data, max_pages=2)
    errors.extend(extraction_errors)
    
    # Create page results
    for i in range(len(images)):
        pages.append(PageResult(
            page_number=i + 1,
            description=f"Page {i + 1} extracted successfully"
        ))
    
    # Extract metadata using Gemini
    if images:
        metadata, meta_error = extract_metadata_with_gemini(images)
        if meta_error:
            errors.append(f"Metadata extraction error: {meta_error}")
    else:
        metadata = Metadata()
        errors.append("No images extracted from PDF for metadata analysis")
    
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
        "message": "Quantum PDF Metadata Extractor API",
        "version": "2.0.0",
        "endpoints": {
            "health": "/health",
            "extract": "/extract-metadata"
        }
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "api.index:app",
        host="0.0.0.0",
        port=int(os.getenv("PORT", "8000")),
        reload=True
    )