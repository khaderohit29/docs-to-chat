"""
Pydantic Schemas for Document

Defines request/response models for document-related endpoints.
"""
from datetime import datetime
from typing import TYPE_CHECKING, List, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from api.enums import DocumentStatus, FileType, ProcessingMethod

if TYPE_CHECKING:
    from api.schemas.chunk import ChunkResponse
    from api.schemas.user import UserSummary


class JargonReplacement(BaseModel):
    """Jargon replacement pair"""
    jargon: str = Field(..., min_length=1, description="Original jargon term")
    replacement: str = Field(..., min_length=1, description="Replacement term")
    
    model_config = ConfigDict(from_attributes=True)


class DocumentBase(BaseModel):
    """Base document schema with common fields"""
    file_name: str = Field(..., min_length=1, max_length=500)
    file_type: Optional[str] = None
    file_size: Optional[int] = Field(None, ge=0)
    processing_method: Optional[str] = None
    
    anonymized_title: Optional[str] = None
    year_of_study: Optional[str] = Field(None, max_length=10)
    study_region: Optional[str] = Field(None, max_length=100)
    company_name: Optional[str] = Field(None, max_length=200)
    status: str = Field(default=DocumentStatus.UPLOADED.value)
    
    client_categories: List[str] = Field(default_factory=list)
    study_types: List[str] = Field(default_factory=list)
    research_methodologies: List[str] = Field(default_factory=list)
    consumer_segments: List[str] = Field(default_factory=list)
    miscellaneous_tags: List[str] = Field(default_factory=list)
    
    document_description: Optional[str] = None
    
    model_config = ConfigDict(from_attributes=True)


class DocumentCreate(DocumentBase):
    """Schema for creating a document"""
    anonymized_text: str = Field(..., min_length=1, description="Required anonymized content")
    jargons: List[JargonReplacement] = Field(default_factory=list)
    token_count: Optional[int] = Field(None, ge=0, description="Total number of tokens from chunking")
    created_by: Optional[str] = Field(None, max_length=255, description="User ID who created the document")


class DocumentUpdate(BaseModel):
    """Schema for updating a document"""
    anonymized_title: Optional[str] = None
    year_of_study: Optional[str] = None
    study_region: Optional[str] = None
    company_name: Optional[str] = None
    status: Optional[str] = None
    
    client_categories: Optional[List[str]] = None
    study_types: Optional[List[str]] = None
    research_methodologies: Optional[List[str]] = None
    consumer_segments: Optional[List[str]] = None
    miscellaneous_tags: Optional[List[str]] = None
    
    document_description: Optional[str] = None
    
    model_config = ConfigDict(from_attributes=True)


class DocumentSummary(BaseModel):
    """Lightweight document summary for listings"""
    id: UUID
    file_name: str
    anonymized_title: Optional[str] = None
    year_of_study: Optional[str] = None
    study_region: Optional[str] = None
    status: str
    
    client_categories: List[str]
    study_types: List[str]
    research_methodologies: List[str]
    consumer_segments: List[str]
    
    created_at: datetime
    updated_at: datetime
    
    model_config = ConfigDict(from_attributes=True)


class DocumentResponse(DocumentBase):
    """Full document response"""
    id: UUID
    anonymized_text: Optional[str] = None
    jargons: dict = Field(default_factory=dict)
    total_chunks: int = 0
    token_count: Optional[int] = None
    created_by: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    
    model_config = ConfigDict(from_attributes=True)


class DocumentResponseWithCreator(DocumentResponse):
    """Document response with creator information included"""
    creator: Optional["UserSummary"] = Field(None, description="User who created the document")
    
    model_config = ConfigDict(from_attributes=True)


class DocumentWithChunks(DocumentResponse):
    """Document response with chunks included"""
    chunks: List["ChunkResponse"] = Field(default_factory=list)
    
    model_config = ConfigDict(from_attributes=True)


# Request/Response models for API endpoints

class DocumentSubmitRequest(BaseModel):
    """Request model for document submission"""
    file_name: str = Field(..., min_length=1)
    file_type: str
    file_size: Optional[int] = None
    processing_method: str
    
    anonymized_title: Optional[str] = None
    year_of_study: Optional[str] = None
    study_region: Optional[str] = None
    company_name: Optional[str] = None
    
    client_categories: List[str] = Field(default_factory=list)
    study_types: List[str] = Field(default_factory=list)
    research_methodologies: List[str] = Field(default_factory=list)
    consumer_segments: List[str] = Field(default_factory=list)
    miscellaneous_tags: List[str] = Field(default_factory=list)
    
    anonymized_text: str = Field(..., min_length=1)
    document_description: Optional[str] = None
    jargons: List[JargonReplacement] = Field(default_factory=list)
    
    model_config = ConfigDict(from_attributes=True)


class DocumentSubmitResponse(BaseModel):
    """Response model for document submission"""
    success: bool
    document_id: Optional[UUID] = None
    message: str
    errors: List[str] = Field(default_factory=list)
    
    model_config = ConfigDict(from_attributes=True)


class ConversationMessage(BaseModel):
    """Single message in a conversation"""
    role: str = Field(..., description="Message role: 'user' or 'assistant'")
    content: str = Field(..., description="Message content")
    
    model_config = ConfigDict(from_attributes=True)


class DocumentSearchRequest(BaseModel):
    """Request model for document search"""
    query: str = Field(..., min_length=1)
    limit: int = Field(default=10, ge=1, le=100)
    offset: int = Field(default=0, ge=0)
    
    # Conversation memory
    conversation_id: Optional[str] = Field(None, description="Optional conversation ID for maintaining context")
    conversation_history: Optional[List[ConversationMessage]] = Field(
        None, 
        description="Previous messages in the conversation for context"
    )
    
    # Filters
    client_categories: Optional[List[str]] = None
    study_types: Optional[List[str]] = None
    research_methodologies: Optional[List[str]] = None
    consumer_segments: Optional[List[str]] = None
    year_of_study: Optional[str] = None
    study_region: Optional[str] = None
    status: Optional[str] = None
    
    # Document ID filter for filtering by specific documents
    document_ids: Optional[List[UUID]] = None
    
    # Full context mode - use full document content when token count allows
    use_full_context: bool = Field(default=True, description="Use full document content when token count < 150k")
    
    def get_filters(self) -> dict:
        """Get non-None filters as dictionary"""
        filters = {}
        if self.client_categories:
            filters["client_categories"] = self.client_categories
        if self.study_types:
            filters["study_types"] = self.study_types
        if self.research_methodologies:
            filters["research_methodologies"] = self.research_methodologies
        if self.consumer_segments:
            filters["consumer_segments"] = self.consumer_segments
        if self.year_of_study:
            filters["year_of_study"] = self.year_of_study
        if self.study_region:
            filters["study_region"] = self.study_region
        if self.status:
            filters["status"] = self.status
        if self.document_ids:
            filters["document_ids"] = self.document_ids
        return filters
    
    model_config = ConfigDict(from_attributes=True)


class DocumentSearchResult(BaseModel):
    """Individual search result"""
    id: UUID
    file_name: str
    anonymized_title: Optional[str] = None
    
    client_categories: Optional[List[str]] = None
    study_types: Optional[List[str]] = None
    research_methodologies: Optional[List[str]] = None
    consumer_segments: Optional[List[str]] = None
    miscellaneous_tags: Optional[List[str]] = None
    
    year_of_study: Optional[str] = None
    study_region: Optional[str] = None
    
    similarity_score: float = 0.0
    snippet: str = ""
    created_at: str
    matching_chunks: Optional[int] = None
    
    model_config = ConfigDict(from_attributes=True)


class DocumentSearchResponse(BaseModel):
    """Response model for document search"""
    success: bool
    results: List[DocumentSearchResult]
    total: int
    ai_response: Optional[str] = None
    query_type: Optional[str] = Field(None, description="Type of query: 'full_context', 'vector', or 'conversation_only'")
    errors: List[str] = Field(default_factory=list)
    
    model_config = ConfigDict(from_attributes=True)

