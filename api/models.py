from typing import List, Optional
from pydantic import BaseModel, Field
from enum import Enum


class FileType(str, Enum):
    """Supported file types for processing"""
    PDF = "pdf"
    PPTX = "pptx"
    DOCX = "docx"
    XLSX = "xlsx"
    TXT = "txt"
    

class ProcessingMethod(str, Enum):
    """Processing methods for different file types"""
    IMAGE_BASED = "image_based"  # For PDF, PPTX - converts to images and uses Gemini Vision
    TEXT_BASED = "text_based"    # For DOCX, XLSX, TXT - uses docling for direct text extraction
    

class PageResult(BaseModel):
    page_number: int
    description: str

class Metadata(BaseModel):
    title: Optional[str] = None
    region: Optional[str] = None
    year: Optional[str] = None
    company_name: Optional[str] = None
    company_category: Optional[str] = None

class JargonReplacement(BaseModel):
    jargon: str
    replacement: str
    
class AnonymizeRequest(BaseModel):
    content: str
    client_category: Optional[str] = None
    jargons: List[JargonReplacement] = Field(default_factory=list)
    document_description: Optional[str] = None

class AnonymizeResponse(BaseModel):
    anonymized_content: str
    success: bool
    errors: List[str] = Field(default_factory=list)

class ExtractMetadataResponse(BaseModel):
    filename: str
    file_type: str
    processing_method: str
    use_gemini: bool  # Whether Gemini will be used for analysis
    pages: List[PageResult]
    combined_text: str
    metadata: Metadata
    errors: List[str] = Field(default_factory=list)
    description_job_id: Optional[str] = None


