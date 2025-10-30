"""
Custom Types and Enums for Type Safety

Defines application-wide types, enums, and type aliases.
"""
from enum import Enum
from typing import List
from uuid import UUID as PyUUID

# Type aliases for clarity
DocumentID = PyUUID
ChunkID = PyUUID
MetadataOptionID = PyUUID


class DocumentStatus(str, Enum):
    """Document processing status"""
    UPLOADED = "uploaded"
    PROCESSING = "processing"
    PROCESSED = "processed"
    FAILED = "failed"


class FileType(str, Enum):
    """Supported file types"""
    PDF = "pdf"
    PPTX = "pptx"
    DOCX = "docx"
    XLSX = "xlsx"
    TXT = "txt"
    UNKNOWN = "unknown"


class ProcessingMethod(str, Enum):
    """Document processing methods"""
    IMAGE_BASED = "image_based"  # PDF, PPTX with Gemini Vision
    TEXT_BASED = "text_based"    # DOCX, XLSX, TXT with text extraction
    HYBRID = "hybrid"             # Combined approach
    UNKNOWN = "unknown"


class MetadataCategory(str, Enum):
    """Metadata option categories"""
    CLIENT_CATEGORY = "client_category"
    CONSUMER_SEGMENT = "consumer_segment"
    METHODOLOGY = "methodology"
    STUDY_TYPE = "study_type"
    MISC_TAG = "misc_tag"


# Default metadata values for initialization
DEFAULT_CLIENT_CATEGORIES = [
    "FMCG", "Automotive", "Hospitality", "NGO", "Technology",
    "Finance", "Healthcare", "Retail", "Energy", "Telecom"
]

DEFAULT_CONSUMER_SEGMENTS = [
    "Senior", "Gen Z", "HB (high-builder)"
]

DEFAULT_METHODOLOGIES = [
    "Semiotic Analysis", "IDIs", "Quantitative Survey"
]

DEFAULT_STUDY_TYPES = [
    "Innovation Study", "Consumer Research Study", "Strategic Report"
]

DEFAULT_MISC_TAGS = [
    "Award-winning", "Exploratory Study", "New Methodology"
]

