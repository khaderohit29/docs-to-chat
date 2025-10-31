"""
Pydantic Schemas for API Requests/Responses

Defines schemas for various API operations like metadata extraction, anonymization, etc.
"""
from typing import Dict, List, Optional

from pydantic import BaseModel, ConfigDict, Field

from api.schemas.document import JargonReplacement


class PageInfo(BaseModel):
    """Information about a processed page"""
    page_number: int
    description: str
    
    model_config = ConfigDict(from_attributes=True)


class ExtractedMetadata(BaseModel):
    """Extracted metadata from a document"""
    title: Optional[str] = None
    region: Optional[str] = None
    year: Optional[str] = None
    company_name: Optional[str] = None
    company_category: Optional[str] = None
    research_methodologies: List[str] = Field(default_factory=list)
    study_types: List[str] = Field(default_factory=list)
    consumer_segments: List[str] = Field(default_factory=list)
    miscellaneous_tags: List[str] = Field(default_factory=list)
    
    model_config = ConfigDict(from_attributes=True)


class ExtractMetadataResponse(BaseModel):
    """Response for metadata extraction"""
    filename: str
    file_type: str
    processing_method: str
    use_gemini: bool
    pages: List[PageInfo] = Field(default_factory=list)
    combined_text: str = ""
    metadata: ExtractedMetadata
    errors: List[str] = Field(default_factory=list)
    description_job_id: Optional[str] = None
    
    model_config = ConfigDict(from_attributes=True)


class AnonymizeRequest(BaseModel):
    """Request for content anonymization"""
    content: str = Field(..., min_length=1)
    client_category: str = Field(..., min_length=1)
    company_name: Optional[str] = None
    jargons: List[JargonReplacement] = Field(default_factory=list)
    document_description: Optional[str] = None
    
    model_config = ConfigDict(from_attributes=True)


class AnonymizeResponse(BaseModel):
    """Response for content anonymization"""
    anonymized_content: str
    success: bool
    errors: List[str] = Field(default_factory=list)
    
    model_config = ConfigDict(from_attributes=True)


class HealthResponse(BaseModel):
    """Health check response"""
    status: str
    version: str
    
    model_config = ConfigDict(from_attributes=True)



