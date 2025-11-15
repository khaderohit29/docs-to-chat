"""
Unified document service that routes to appropriate processing method based on file type.
"""
import logging
from typing import Tuple, List, Optional, Dict

from api.schemas.api import ExtractedMetadata as Metadata, PageInfo as PageResult
from api.enums import FileType, ProcessingMethod
from .image_document_service import ImageDocumentService
from .docling_service import DoclingService
from .gemini_service import extract_metadata_from_text

logger = logging.getLogger(__name__)


class DocumentService:
    """
    Unified service for processing various document types.
    Routes to appropriate processor based on file type.
    """
    
    # Mapping of file extensions to file types
    FILE_TYPE_MAP = {
        'pdf': FileType.PDF,
        'pptx': FileType.PPTX,
        'docx': FileType.DOCX,
        'xlsx': FileType.XLSX,
        'txt': FileType.TXT,
    }
    
    # Mapping of file types to processing methods
    PROCESSING_METHOD_MAP = {
        FileType.PDF: ProcessingMethod.IMAGE_BASED,
        FileType.PPTX: ProcessingMethod.IMAGE_BASED,
        FileType.DOCX: ProcessingMethod.TEXT_BASED,
        FileType.XLSX: ProcessingMethod.TEXT_BASED,
        FileType.TXT: ProcessingMethod.TEXT_BASED,
    }
    
    def __init__(self):
        self.image_service = ImageDocumentService()
        self.docling_service = DoclingService()
    
    @staticmethod
    def detect_file_type(filename: str) -> Tuple[FileType | None, str]:
        """
        Detect file type from filename.
        
        Args:
            filename: Name of the file
            
        Returns:
            Tuple of (FileType or None, error_message)
        """
        if not filename:
            return None, "Filename is required"
        
        # Get file extension
        parts = filename.lower().rsplit('.', 1)
        if len(parts) < 2:
            return None, f"No file extension found in filename: {filename}"
        
        ext = parts[1]
        
        # Check if supported
        if ext not in DocumentService.FILE_TYPE_MAP:
            supported = ', '.join(DocumentService.FILE_TYPE_MAP.keys())
            return None, f"Unsupported file type: .{ext}. Supported types: {supported}"
        
        return DocumentService.FILE_TYPE_MAP[ext], ""
    
    @staticmethod
    def get_processing_method(file_type: FileType) -> ProcessingMethod:
        """
        Get the processing method for a file type.
        
        Args:
            file_type: The file type
            
        Returns:
            ProcessingMethod to use
        """
        return DocumentService.PROCESSING_METHOD_MAP.get(file_type, ProcessingMethod.IMAGE_BASED)
    
    @staticmethod
    def should_use_gemini_by_default(file_type: FileType) -> bool:
        """
        Determine if Gemini should be used by default for this file type.
        
        Args:
            file_type: The file type
            
        Returns:
            True if Gemini should be used by default
        """
        # Image-based processing always uses Gemini
        # Text-based processing can optionally use Gemini
        processing_method = DocumentService.get_processing_method(file_type)
        return processing_method == ProcessingMethod.IMAGE_BASED
    
    def extract_metadata_from_document(
        self, 
        file_data: bytes, 
        filename: str,
        use_gemini: bool = True,
        metadata_options: Optional[Dict[str, List[str]]] = None,
        user_id: Optional[str] = None
    ) -> Tuple[List[PageResult], Metadata, List[str], FileType, ProcessingMethod]:
        """
        Extract metadata from any supported document type.
        ALL metadata extraction uses Gemini for consistent JSON responses.
        
        Args:
            file_data: Raw bytes of the file
            filename: Original filename with extension
            use_gemini: Whether to use Gemini (kept for compatibility, but always True for metadata)
            metadata_options: Dictionary mapping category to list of available values from DB
            user_id: Optional user ID for user-specific file operations
            
        Returns:
            Tuple of (pages, metadata, errors, file_type, processing_method)
        """
        errors = []
        
        # Detect file type
        file_type, error = self.detect_file_type(filename)
        if error:
            errors.append(error)
            return [], Metadata(), errors, None, None
        
        # Get processing method
        processing_method = self.get_processing_method(file_type)
        
        logger.info("Processing %s with method: %s (Gemini: Always ON for metadata, user: %s)", 
                   filename, processing_method.value, user_id or "anonymous")
        
        # Route to appropriate service
        if processing_method == ProcessingMethod.IMAGE_BASED:
            # PDF/PPTX: Convert to images → Send to Gemini Vision → Get metadata JSON
            pages, metadata, proc_errors = self.image_service.extract_metadata_from_document(
                file_data, filename, metadata_options=metadata_options, user_id=user_id
            )
            errors.extend(proc_errors)
            
        else:  # TEXT_BASED
            # DOCX/XLSX/TXT: Extract text → Send text to Gemini → Get metadata JSON
            logger.info("Extracting text from %s using text processor...", filename)
            
            # Extract text only (no metadata heuristics)
            text, pages, proc_errors = self.docling_service.extract_text_only(
                file_data, filename, user_id=user_id
            )
            errors.extend(proc_errors)
            
            if text:
                # Send extracted text to Gemini for metadata extraction
                logger.info("Sending %d characters to Gemini for metadata extraction...", len(text))
                metadata, meta_error = extract_metadata_from_text(text, metadata_options=metadata_options)
                
                if meta_error:
                    errors.append(f"Gemini metadata extraction error: {meta_error}")
                    logger.warning("Metadata extraction failed: %s", meta_error)
                else:
                    logger.info("✅ Metadata extracted successfully via Gemini")
            else:
                metadata = Metadata()
                errors.append("No text extracted from document for metadata analysis")
        
        return pages, metadata, errors, file_type, processing_method
    
    def generate_document_description(
        self, 
        file_data: bytes, 
        filename: str,
        use_gemini: bool = True,
        user_id: Optional[str] = None
    ) -> Tuple[str, str | None, FileType, ProcessingMethod]:
        """
        Generate comprehensive document description.
        
        Args:
            file_data: Raw bytes of the file
            filename: Original filename with extension
            use_gemini: Whether to use Gemini for analysis
            user_id: Optional user ID for user-specific file operations
            
        Returns:
            Tuple of (description, error_message, file_type, processing_method)
        """
        # Detect file type
        file_type, error = self.detect_file_type(filename)
        if error:
            return "", error, None, None
        
        # Get processing method
        processing_method = self.get_processing_method(file_type)
        
        logger.info("Generating description for %s with method: %s, use_gemini: %s, user: %s",
                   filename, processing_method.value, use_gemini, user_id or "anonymous")
        
        # Route to appropriate service
        if processing_method == ProcessingMethod.IMAGE_BASED:
            # Image-based always uses Gemini Vision
            description, error = self.image_service.generate_document_description(
                file_data, filename, user_id=user_id
            )
        else:  # TEXT_BASED
            # Text-based uses docling extraction
            description, error = self.docling_service.generate_document_description(
                file_data, filename, user_id=user_id
            )
            
            # If use_gemini is True, we could enhance the description with Gemini
            # For now, we'll use the direct text extraction
            if use_gemini and description:
                logger.info("Gemini enhancement for text-based documents could be added here")
        
        return description, error, file_type, processing_method

