"""
Pydantic Schemas for Metadata Options

Defines request/response models for metadata management.
"""
from datetime import datetime
from typing import Dict, List, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from api.enums import MetadataCategory


class MetadataOptionBase(BaseModel):
    """Base metadata option schema"""
    category: str = Field(..., min_length=1, max_length=50)
    value: str = Field(..., min_length=1, max_length=200)
    is_active: bool = True
    
    model_config = ConfigDict(from_attributes=True)


class CreateMetadataOptionRequest(MetadataOptionBase):
    """Request for creating a metadata option"""
    pass


class UpdateMetadataOptionRequest(BaseModel):
    """Request for updating a metadata option"""
    value: Optional[str] = Field(None, min_length=1, max_length=200)
    is_active: Optional[bool] = None
    
    model_config = ConfigDict(from_attributes=True)


class MetadataOptionResponse(MetadataOptionBase):
    """Response with metadata option details"""
    id: UUID
    created_at: datetime
    updated_at: datetime
    
    model_config = ConfigDict(from_attributes=True)


class MetadataOptionResponseWrapper(BaseModel):
    """Wrapper for single metadata option responses"""
    success: bool
    option: Optional[MetadataOptionResponse] = None
    message: str = ""
    errors: List[str] = Field(default_factory=list)
    
    model_config = ConfigDict(from_attributes=True)


class MetadataOptionItem(BaseModel):
    """Individual metadata option in grouped response"""
    id: str
    value: str
    is_active: bool = True
    
    model_config = ConfigDict(from_attributes=True)


class MetadataOptionsResponse(BaseModel):
    """Response with all metadata options grouped by category"""
    success: bool
    options: Dict[str, List[MetadataOptionItem]] = Field(default_factory=dict)
    errors: List[str] = Field(default_factory=list)
    
    model_config = ConfigDict(from_attributes=True)

