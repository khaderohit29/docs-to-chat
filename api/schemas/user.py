"""
Pydantic Schemas for User

Defines response models for user-related data from Better Auth.
"""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field


class UserResponse(BaseModel):
    """User response schema"""
    id: str = Field(..., description="User ID from Better Auth")
    name: str = Field(..., description="User's full name")
    email: str = Field(..., description="User's email address")
    email_verified: bool = Field(..., description="Whether email is verified")
    image: Optional[str] = Field(None, description="User's profile image URL")
    role: Optional[str] = Field(None, description="User's role")
    created_at: datetime = Field(..., description="Account creation timestamp")
    updated_at: datetime = Field(..., description="Last update timestamp")
    
    model_config = ConfigDict(from_attributes=True)


class UserSummary(BaseModel):
    """Lightweight user summary for listings"""
    id: str
    name: str
    email: str
    
    model_config = ConfigDict(from_attributes=True)

