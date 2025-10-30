"""
Pydantic Schemas for Document Chunks

Defines request/response models for chunk-related operations.
"""
from datetime import datetime
from typing import List, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class ChunkBase(BaseModel):
    """Base chunk schema"""
    chunk_index: int = Field(..., ge=0)
    chunk_text: str = Field(..., min_length=1)
    enriched_text: str = Field(..., min_length=1)
    
    model_config = ConfigDict(from_attributes=True)


class ChunkCreate(ChunkBase):
    """Schema for creating a chunk"""
    document_id: UUID
    embedding: Optional[List[float]] = None


class ChunkUpdate(BaseModel):
    """Schema for updating a chunk"""
    chunk_text: Optional[str] = None
    enriched_text: Optional[str] = None
    embedding: Optional[List[float]] = None
    
    model_config = ConfigDict(from_attributes=True)


class ChunkResponse(ChunkBase):
    """Chunk response with full details"""
    id: UUID
    document_id: UUID
    created_at: datetime
    
    # Embedding is typically not sent in responses (large)
    # Include only when specifically requested
    
    model_config = ConfigDict(from_attributes=True)


class ChunkWithEmbedding(ChunkResponse):
    """Chunk response including embedding vector"""
    embedding: Optional[List[float]] = None
    
    model_config = ConfigDict(from_attributes=True)


class ChunkSearchResult(BaseModel):
    """Search result for a chunk with similarity score"""
    id: UUID
    document_id: UUID
    chunk_index: int
    enriched_text: str
    similarity: float = Field(..., ge=0.0, le=1.0)
    
    model_config = ConfigDict(from_attributes=True)



