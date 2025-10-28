from typing import Any, Any, List, Optional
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
    """Request model for searching documents with metadata filters"""
    query: str
    limit: int = Field(default=10, ge=1, le=100)
    
    # All metadata filters (matching database schema and frontend usage)
    client_categories: Optional[List[str]] = None
    study_types: Optional[List[str]] = None
    research_methodologies: Optional[List[str]] = None
    consumer_segments: Optional[List[str]] = None
    miscellaneous_tags: Optional[List[str]] = None
    study_region: Optional[str] = None
    anonymized_title: Optional[str] = None
    status: Optional[str] = None
    
    # Year range filters (frontend uses year_from/year_to)
    year_from: Optional[str | int] = None
    year_to: Optional[str | int] = None
    year_of_study: Optional[str | int] = None  # Legacy single year field
    
    # Generic filters for future extensibility
    filters: Optional[dict] = Field(default_factory=dict)
    
    # Special flags
    force_sql_mode: Optional[bool] = None
    
    def get_filters(self) -> dict:
        """Get combined filters from all fields"""
        combined = dict(self.filters) if self.filters else {}
        
        # Add all specific filter fields
        if self.client_categories:
            combined['client_categories'] = self.client_categories
        if self.study_types:
            combined['study_types'] = self.study_types
        if self.research_methodologies:
            combined['research_methodologies'] = self.research_methodologies
        if self.consumer_segments:
            combined['consumer_segments'] = self.consumer_segments
        if self.miscellaneous_tags:
            combined['miscellaneous_tags'] = self.miscellaneous_tags
        if self.study_region:
            combined['study_region'] = self.study_region
        if self.anonymized_title:
            combined['anonymized_title'] = self.anonymized_title
        if self.status:
            combined['status'] = self.status
        
        # Handle year filters (prioritize range over single year)
        if self.year_from:
            combined['year_from'] = str(self.year_from)
        if self.year_to:
            combined['year_to'] = str(self.year_to)
        if self.year_of_study and not self.year_from and not self.year_to:
            # Only use legacy year_of_study if no range is specified
            combined['year_of_study'] = str(self.year_of_study)
        
        # Handle special flags
        if self.force_sql_mode is not None:
            combined['force_sql_mode'] = self.force_sql_mode
        
        return combined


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
    research_methodologies: Optional[List[str]] = None
    consumer_segments: Optional[List[str]] = None
    miscellaneous_tags: Optional[List[str]] = None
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




