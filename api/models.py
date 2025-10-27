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


class DocumentSubmitRequest(BaseModel):
    """Request model for submitting a complete document"""
    # File information
    file_name: str
    file_type: Optional[str] = None
    file_size: Optional[int] = None
    processing_method: Optional[str] = None
    
    # Metadata fields (matching database schema)
    anonymized_title: Optional[str] = None
    year_of_study: Optional[str] = None
    study_region: Optional[str] = None
    status: str = "uploaded"
    
    # Multi-select fields (arrays)
    client_categories: List[str] = Field(default_factory=list)
    study_types: List[str] = Field(default_factory=list)
    research_methodologies: List[str] = Field(default_factory=list)
    consumer_segments: List[str] = Field(default_factory=list)
    miscellaneous_tags: List[str] = Field(default_factory=list)
    
    # Content
    anonymized_text: str
    document_description: Optional[str] = None
    
    # Jargons
    jargons: List[JargonReplacement] = Field(default_factory=list)


class DocumentSubmitResponse(BaseModel):
    """Response model for document submission"""
    success: bool
    document_id: Optional[str] = None
    message: str
    errors: List[str] = Field(default_factory=list)


class DocumentSearchRequest(BaseModel):
    """Request model for searching documents"""
    query: str
    limit: int = Field(default=10, ge=1, le=100)
    client_categories: Optional[List[str]] = None
    study_types: Optional[List[str]] = None
    year_of_study: Optional[str | int] = None  # Accept both string and int


class DocumentChunk(BaseModel):
    """Single document chunk"""
    id: str
    document_id: str
    chunk_index: int
    chunk_text: str
    enriched_text: str
    similarity_score: Optional[float] = None


class DocumentSearchResult(BaseModel):
    """Single document search result"""
    id: str
    file_name: str
    anonymized_title: Optional[str]
    client_categories: Optional[List[str]]
    study_types: Optional[List[str]]
    year_of_study: Optional[str]
    study_region: Optional[str]
    similarity_score: float
    snippet: str
    created_at: str
    total_chunks: Optional[int] = None
    matching_chunks: Optional[List[DocumentChunk]] = None


class DocumentSearchResponse(BaseModel):
    """Response model for document search"""
    success: bool
    results: List[DocumentSearchResult]
    total: int
    ai_response: Optional[str] = None  # AI-generated answer based on search results
    errors: List[str] = Field(default_factory=list)


# Metadata Options Models
class MetadataOption(BaseModel):
    """Single metadata option"""
    id: str
    value: str
    is_active: Optional[bool] = True


class MetadataOptionsResponse(BaseModel):
    """Response model for fetching all metadata options"""
    success: bool
    options: dict  # {category: [MetadataOption]}
    errors: List[str] = Field(default_factory=list)


class CreateMetadataOptionRequest(BaseModel):
    """Request model for creating a metadata option"""
    category: str  # 'client_category', 'consumer_segment', 'methodology', 'study_type', 'misc_tag'
    value: str


class UpdateMetadataOptionRequest(BaseModel):
    """Request model for updating a metadata option"""
    value: Optional[str] = None
    is_active: Optional[bool] = None


class MetadataOptionResponse(BaseModel):
    """Response model for single metadata option operation"""
    success: bool
    option: Optional[MetadataOption] = None
    message: str
    errors: List[str] = Field(default_factory=list)




