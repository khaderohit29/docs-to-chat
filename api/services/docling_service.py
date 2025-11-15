"""
Service for processing text-based documents (DOCX, XLSX, TXT) using docling.
"""
import logging
import os
import tempfile
from typing import Tuple, List
import re

from api.schemas.api import ExtractedMetadata as Metadata, PageInfo as PageResult

logger = logging.getLogger(__name__)


def clean_extracted_text(text: str) -> str:
    """Clean up extracted text by removing unwanted artifacts."""
    if not text:
        return text
    
    # Remove excessive whitespace
    text = re.sub(r'\n{3,}', '\n\n', text)
    text = re.sub(r' {2,}', ' ', text)
    
    # Remove control characters except newlines and tabs
    text = ''.join(char for char in text if char.isprintable() or char in '\n\t')
    
    return text.strip()


class DoclingService:
    """Service for processing text-based documents using docling and python-docx."""
    
    def __init__(self):
        self.supported_formats = ['docx', 'xlsx', 'txt']
    
    def extract_text_from_docx(self, file_data: bytes, filename: str, max_paragraphs: int = None, user_id: str = None) -> Tuple[str, List[str]]:
        """
        Extract text content from DOCX files using python-docx.
        Extracts headers and paragraphs.
        
        Args:
            file_data: Raw bytes of the DOCX document
            filename: Original filename with extension
            max_paragraphs: Maximum paragraphs to extract (None = all pages)
            user_id: Optional user ID for user-specific temp file operations
            
        Returns:
            Tuple of (extracted_text, errors)
        """
        errors = []
        temp_file_path = None
        
        try:
            from docx import Document
        except ImportError:
            error_msg = "python-docx library not installed. Please install: pip install python-docx"
            logger.error(error_msg)
            errors.append(error_msg)
            return "", errors
        
        try:
            # Create temp directory in project directory (not system temp) for cloud compatibility
            api_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
            base_temp_dir = os.path.join(api_dir, "temp_files")
            os.makedirs(base_temp_dir, exist_ok=True)
            
            # Create user-specific subdirectory if provided
            if user_id:
                safe_user_id = "".join(c for c in str(user_id) if c.isalnum() or c in ('-', '_'))[:50]
                user_temp_dir = os.path.join(base_temp_dir, safe_user_id)
                os.makedirs(user_temp_dir, exist_ok=True)
                temp_dir = user_temp_dir
            else:
                temp_dir = base_temp_dir
            
            # Save file temporarily with user-specific prefix
            file_ext = os.path.splitext(filename)[1]
            prefix = "docx_"
            with tempfile.NamedTemporaryFile(mode='wb', suffix=file_ext, delete=False, prefix=prefix, dir=temp_dir) as temp_file:
                temp_file.write(file_data)
                temp_file_path = temp_file.name
            
            mode = "metadata (first 2 pages)" if max_paragraphs else "full document"
            logger.info("Extracting text from DOCX %s for %s...", filename, mode)
            
            # Load document
            doc = Document(temp_file_path)
            content_parts = []
            
            # Extract header from first section
            if doc.sections and doc.sections[0].header:
                for paragraph in doc.sections[0].header.paragraphs:
                    text = paragraph.text.strip()
                    if text:
                        content_parts.append(text)
            
            # Extract paragraphs
            paragraph_count = 0
            for paragraph in doc.paragraphs:
                text = paragraph.text.strip()
                if text:
                    content_parts.append(text)
                    paragraph_count += 1
                    if max_paragraphs and paragraph_count >= max_paragraphs:
                        break
            
            # Combine and clean
            full_text = "\n\n".join(content_parts)
            cleaned_text = clean_extracted_text(full_text)
            
            print("text", cleaned_text)
            if not cleaned_text:
                errors.append("No text content could be extracted from the DOCX document")
                return "", errors
            
            logger.info("Extracted %d characters from DOCX (%d paragraphs)", len(cleaned_text), paragraph_count)
            return cleaned_text, errors
            
        except Exception as e:
            logger.exception("Error extracting text from DOCX document")
            errors.append(f"DOCX extraction error: {str(e)}")
            return "", errors
            
        finally:
            if temp_file_path and os.path.exists(temp_file_path):
                try:
                    os.remove(temp_file_path)
                except Exception as e:
                    logger.warning("Failed to clean up temporary file %s: %s", temp_file_path, e)
    
    def extract_text_from_document(self, file_data: bytes, filename: str, max_paragraphs: int = None, user_id: str = None) -> Tuple[str, List[str]]:
        """
        Extract text content from text-based documents.
        
        Args:
            file_data: Raw bytes of the document
            filename: Original filename with extension
            max_paragraphs: For DOCX - max paragraphs (None = all), ignored for other types
            user_id: Optional user ID for user-specific temp file operations
            
        Returns:
            Tuple of (extracted_text, errors)
        """
        file_ext = os.path.splitext(filename)[1].lower()
        
        # Route DOCX files to python-docx pipeline
        if file_ext == '.docx':
            return self.extract_text_from_docx(file_data, filename, max_paragraphs, user_id=user_id)
        
        # Use docling for XLSX and TXT files
        errors = []
        temp_file_path = None
        
        try:
            from docling.document_converter import DocumentConverter
        except ImportError:
            error_msg = "Docling library not installed. Please install: pip install docling"
            logger.error(error_msg)
            errors.append(error_msg)
            return "", errors
        
        try:
            # Create temp directory in project directory (not system temp) for cloud compatibility
            api_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
            base_temp_dir = os.path.join(api_dir, "temp_files")
            os.makedirs(base_temp_dir, exist_ok=True)
            
            # Create user-specific subdirectory if provided
            if user_id:
                safe_user_id = "".join(c for c in str(user_id) if c.isalnum() or c in ('-', '_'))[:50]
                user_temp_dir = os.path.join(base_temp_dir, safe_user_id)
                os.makedirs(user_temp_dir, exist_ok=True)
                temp_dir = user_temp_dir
            else:
                temp_dir = base_temp_dir
            
            # Save temporarily with prefix
            prefix = "docling_"
            with tempfile.NamedTemporaryFile(mode='wb', suffix=file_ext, delete=False, prefix=prefix, dir=temp_dir) as temp_file:
                temp_file.write(file_data)
                temp_file_path = temp_file.name
            
            logger.info("Extracting text from %s using docling...", filename)
            
            # Convert document
            converter = DocumentConverter()
            result = converter.convert(temp_file_path)
            
            # Extract text
            if hasattr(result, 'document') and hasattr(result.document, 'export_to_markdown'):
                text = result.document.export_to_markdown()
            elif hasattr(result, 'text'):
                text = result.text
            else:
                text = str(result)
            
            cleaned_text = clean_extracted_text(text)
            
            if not cleaned_text:
                errors.append("No text content could be extracted from the document")
                return "", errors
            
            logger.info("Extracted %d characters from %s", len(cleaned_text), filename)
            return cleaned_text, errors
            
        except Exception as e:
            logger.exception("Error extracting text from document")
            errors.append(f"Text extraction error: {str(e)}")
            return "", errors
            
        finally:
            if temp_file_path and os.path.exists(temp_file_path):
                try:
                    os.remove(temp_file_path)
                except Exception as e:
                    logger.warning("Failed to clean up temporary file %s: %s", temp_file_path, e)

    def extract_text_only(self, file_data: bytes, filename: str, user_id: str = None) -> Tuple[str, List[PageResult], List[str]]:
        """
        Extract text for metadata extraction (first 2 pages only).
        For DOCX: extracts header + first ~10 paragraphs.
        For XLSX/TXT: extracts first ~500 characters for metadata.
        
        Args:
            file_data: Raw bytes of the document
            filename: Original filename with extension
            user_id: Optional user ID for user-specific temp file operations
            
        Returns:
            Tuple of (extracted_text, pages, errors)
        """
        file_ext = os.path.splitext(filename)[1].lower()
        
        # Extract limited text for metadata (first 2 pages ~ 10 paragraphs)
        text, extraction_errors = self.extract_text_from_document(file_data, filename, max_paragraphs=10, user_id=user_id)
        
        if not text:
            return "", [], extraction_errors
        
        # For non-DOCX files (XLSX, TXT) processed by docling, limit to 500 characters for metadata
        # DOCX already has paragraph limiting, so only truncate for other formats
        if file_ext != '.docx':
            original_length = len(text)
            text = text[:500]
            logger.info("Truncated %s text from %d to %d characters for metadata extraction", 
                       file_ext, original_length, len(text))
        
        pages = [PageResult(
            page_number=1,
            description=f"Text extracted for metadata ({len(text)} characters)"
        )]
        
        return text, pages, extraction_errors

    def generate_document_description(self, file_data: bytes, filename: str, user_id: str = None) -> Tuple[str, str | None]:
        """
        Generate document description by extracting ALL pages using docling.
        Uses docling for ALL file types (DOCX, XLSX, TXT) for complete extraction.
        
        Args:
            file_data: Raw bytes of the document
            filename: Original filename with extension
            user_id: Optional user ID for user-specific temp file operations
            
        Returns:
            Tuple of (description_text, error_message)
        """
        errors = []
        temp_file_path = None
        file_ext = os.path.splitext(filename)[1].lower()
        
        try:
            from docling.document_converter import DocumentConverter
        except ImportError:
            error_msg = "Docling library not installed. Please install: pip install docling"
            logger.error(error_msg)
            return "", error_msg
        
        try:
            # Create temp directory in project directory (not system temp) for cloud compatibility
            api_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
            base_temp_dir = os.path.join(api_dir, "temp_files")
            os.makedirs(base_temp_dir, exist_ok=True)
            
            # Create user-specific subdirectory if provided
            if user_id:
                safe_user_id = "".join(c for c in str(user_id) if c.isalnum() or c in ('-', '_'))[:50]
                user_temp_dir = os.path.join(base_temp_dir, safe_user_id)
                os.makedirs(user_temp_dir, exist_ok=True)
                temp_dir = user_temp_dir
            else:
                temp_dir = base_temp_dir
            
            # Save temporarily with prefix
            prefix = "docling_desc_"
            with tempfile.NamedTemporaryFile(mode='wb', suffix=file_ext, delete=False, prefix=prefix, dir=temp_dir) as temp_file:
                temp_file.write(file_data)
                temp_file_path = temp_file.name
            
            logger.info("Extracting FULL document text from %s using docling...", filename)
            
            # Convert document with docling (handles DOCX, XLSX, TXT)
            converter = DocumentConverter()
            result = converter.convert(temp_file_path)
            
            # Extract text
            if hasattr(result, 'document') and hasattr(result.document, 'export_to_markdown'):
                text = result.document.export_to_markdown()
            elif hasattr(result, 'text'):
                text = result.text
            else:
                text = str(result)
            
            cleaned_text = clean_extracted_text(text)
            
            if not cleaned_text:
                return "", "No text content could be extracted from document"
            
            logger.info("Generated description from full document: %d characters", len(cleaned_text))
            
            error_msg = f"Some extraction warnings: {'; '.join(errors)}" if errors else None
            return cleaned_text, error_msg
            
        except Exception as e:
            logger.exception("Error generating document description with docling")
            return "", f"Document description error: {str(e)}"
            
        finally:
            if temp_file_path and os.path.exists(temp_file_path):
                try:
                    os.remove(temp_file_path)
                except Exception as e:
                    logger.warning("Failed to clean up temporary file %s: %s", temp_file_path, e)

