"""
Database package - SQLAlchemy models, session, and utilities
"""
from api.db.base import Base, BaseModel, TimestampMixin, UUIDMixin
from api.db.models import Document, DocumentChunk, MetadataOption, User
from api.db.session import (
    AsyncSessionLocal,
    close_db,
    engine,
    get_db,
    init_db,
)

__all__ = [
    # Base classes
    "Base",
    "BaseModel",
    "UUIDMixin",
    "TimestampMixin",
    # Models
    "Document",
    "DocumentChunk",
    "MetadataOption",
    "User",
    # Session
    "engine",
    "AsyncSessionLocal",
    "get_db",
    "init_db",
    "close_db",
]



