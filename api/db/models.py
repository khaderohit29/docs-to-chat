"""
SQLAlchemy ORM Models for Neon Postgres

Defines database models with proper type hints, relationships, and constraints.
"""
from typing import List, Optional
from uuid import UUID

from pgvector.sqlalchemy import Vector
from sqlalchemy import (
    ARRAY,
    BigInteger,
    Boolean,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from api.db.base import BaseModel
from api.enums import DocumentStatus, FileType, MetadataCategory, ProcessingMethod


class Document(BaseModel):
    """
    Document model - stores document metadata and content
    """
    __tablename__ = "documents"
    
    # File information
    file_name: Mapped[str] = mapped_column(String(500), nullable=False, index=True)
    file_type: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    file_size: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True)
    processing_method: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    
    # Metadata fields
    anonymized_title: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    year_of_study: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)
    study_region: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    company_name: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    status: Mapped[str] = mapped_column(
        String(50),
        default=DocumentStatus.UPLOADED.value,
        nullable=False,
        index=True
    )
    
    # Multi-select fields (arrays)
    client_categories: Mapped[List[str]] = mapped_column(
        ARRAY(Text),
        default=list,
        server_default="{}",
        nullable=False
    )
    study_types: Mapped[List[str]] = mapped_column(
        ARRAY(Text),
        default=list,
        server_default="{}",
        nullable=False
    )
    research_methodologies: Mapped[List[str]] = mapped_column(
        ARRAY(Text),
        default=list,
        server_default="{}",
        nullable=False
    )
    consumer_segments: Mapped[List[str]] = mapped_column(
        ARRAY(Text),
        default=list,
        server_default="{}",
        nullable=False
    )
    miscellaneous_tags: Mapped[List[str]] = mapped_column(
        ARRAY(Text),
        default=list,
        server_default="{}",
        nullable=False
    )
    
    # Content
    anonymized_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    document_description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Jargons (stored as JSONB)
    jargons: Mapped[dict] = mapped_column(
        JSONB,
        default=dict,
        server_default="{}",
        nullable=False
    )
    
    # Statistics
    total_chunks: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    
    # Relationships
    chunks: Mapped[List["DocumentChunk"]] = relationship(
        "DocumentChunk",
        back_populates="document",
        cascade="all, delete-orphan",
        lazy="selectin"  # Load chunks with document
    )
    
    # Indexes
    __table_args__ = (
        Index("idx_documents_client_categories", "client_categories", postgresql_using="gin"),
        Index("idx_documents_study_types", "study_types", postgresql_using="gin"),
        Index("idx_documents_research_methodologies", "research_methodologies", postgresql_using="gin"),
        Index("idx_documents_consumer_segments", "consumer_segments", postgresql_using="gin"),
        Index("idx_documents_created_at", "created_at", postgresql_using="btree"),
        Index("idx_documents_status", "status", postgresql_using="btree"),
    )
    
    def __repr__(self) -> str:
        return f"Document(id={self.id!r}, file_name={self.file_name!r}, status={self.status!r})"


class DocumentChunk(BaseModel):
    """
    Document chunk model - stores text chunks with vector embeddings
    """
    __tablename__ = "document_chunks"
    
    # Foreign key
    document_id: Mapped[UUID] = mapped_column(
        ForeignKey("documents.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    
    # Chunk information
    chunk_index: Mapped[int] = mapped_column(Integer, nullable=False)
    chunk_text: Mapped[str] = mapped_column(Text, nullable=False)
    enriched_text: Mapped[str] = mapped_column(Text, nullable=False)
    
    # Vector embedding (1536 dimensions for Gemini text-embedding-004)
    embedding: Mapped[Optional[List[float]]] = mapped_column(
        Vector(1536),
        nullable=True
    )
    
    # Relationship
    document: Mapped["Document"] = relationship(
        "Document",
        back_populates="chunks"
    )
    
    # Indexes
    __table_args__ = (
        Index(
            "idx_chunks_embedding",
            "embedding",
            postgresql_using="ivfflat",
            postgresql_with={"lists": 100},
            postgresql_ops={"embedding": "vector_cosine_ops"}
        ),
        Index("idx_chunks_document_id", "document_id", postgresql_using="btree"),
        Index(
            "idx_chunks_document_chunk",
            "document_id",
            "chunk_index",
            unique=True,
            postgresql_using="btree"
        ),
    )
    
    def __repr__(self) -> str:
        return f"DocumentChunk(id={self.id!r}, document_id={self.document_id!r}, chunk_index={self.chunk_index!r})"


class MetadataOption(BaseModel):
    """
    Metadata option model - stores dynamic metadata categories and values
    """
    __tablename__ = "metadata_options"
    
    # Category and value
    category: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        index=True
    )
    value: Mapped[str] = mapped_column(
        String(200),
        nullable=False
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        nullable=False,
        index=True
    )
    
    # Indexes and constraints
    __table_args__ = (
        Index("idx_metadata_category", "category", postgresql_using="btree"),
        Index("idx_metadata_active", "is_active", postgresql_using="btree"),
        Index(
            "idx_metadata_category_value",
            "category",
            "value",
            unique=True,
            postgresql_using="btree"
        ),
    )
    
    def __repr__(self) -> str:
        return f"MetadataOption(id={self.id!r}, category={self.category!r}, value={self.value!r})"

