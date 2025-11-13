"""
Pydantic Schemas Package

Exports all schemas for API requests and responses.
"""
from api.schemas.api import (
    AnonymizeRequest,
    AnonymizeResponse,
    ExtractedMetadata,
    ExtractMetadataResponse,
    HealthResponse,
    PageInfo,
)
from api.schemas.chunk import (
    ChunkBase,
    ChunkCreate,
    ChunkResponse,
    ChunkSearchResult,
    ChunkUpdate,
    ChunkWithEmbedding,
)
from api.schemas.document import (
    ConversationMessage,
    DocumentCreate,
    DocumentResponse,
    DocumentSearchRequest,
    DocumentSearchResponse,
    DocumentSearchResult,
    DocumentSubmitRequest,
    DocumentSubmitResponse,
    DocumentSummary,
    DocumentUpdate,
    DocumentWithChunks,
    JargonReplacement,
)
from api.schemas.metadata import (
    CreateMetadataOptionRequest,
    MetadataOptionItem,
    MetadataOptionResponse,
    MetadataOptionResponseWrapper,
    MetadataOptionsResponse,
    UpdateMetadataOptionRequest,
)

__all__ = [
    # API
    "ExtractMetadataResponse",
    "ExtractedMetadata",
    "PageInfo",
    "AnonymizeRequest",
    "AnonymizeResponse",
    "HealthResponse",
    # Document
    "ConversationMessage",
    "DocumentCreate",
    "DocumentUpdate",
    "DocumentResponse",
    "DocumentSummary",
    "DocumentWithChunks",
    "DocumentSubmitRequest",
    "DocumentSubmitResponse",
    "DocumentSearchRequest",
    "DocumentSearchResponse",
    "DocumentSearchResult",
    "JargonReplacement",
    # Chunk
    "ChunkBase",
    "ChunkCreate",
    "ChunkUpdate",
    "ChunkResponse",
    "ChunkWithEmbedding",
    "ChunkSearchResult",
    # Metadata
    "CreateMetadataOptionRequest",
    "UpdateMetadataOptionRequest",
    "MetadataOptionResponse",
    "MetadataOptionResponseWrapper",
    "MetadataOptionsResponse",
    "MetadataOptionItem",
]

