"""
Service for processing image-based documents (PDF, PPTX) by converting to images.
"""
import os
import re
import logging
from typing import List, Tuple, Optional, Dict
from PIL import Image

from ..config import settings
from api.schemas.api import ExtractedMetadata as Metadata, PageInfo as PageResult
from ..utils.image_utils import (
    extract_pages_as_images,
    save_images_temporarily,
    cleanup_temp_files,
    cleanup_pdf_file,
    convert_pptx_to_pdf_with_libreoffice
)
from .gemini_service import extract_metadata_with_gemini, analyze_single_page

logger = logging.getLogger(__name__)


def clean_markdown_content(content: str) -> str:
    """Clean up markdown content by removing unwanted artifacts."""
    if not content:
        return content
    
    # Remove markdown code block wrappers
    content = re.sub(r'^```markdown\s*\n', '', content, flags=re.MULTILINE)
    content = re.sub(r'\n```\s*$', '', content, flags=re.MULTILINE)
    
    # Remove excessive hyphens (likely table separators that got corrupted)
    content = re.sub(r'-{10,}', '', content)
    
    # Clean up multiple consecutive newlines
    content = re.sub(r'\n{3,}', '\n\n', content)
    
    # Remove any remaining code block markers
    content = re.sub(r'```\s*\n?', '', content)
    
    return content.strip()


def convert_pptx_to_images(pptx_data: bytes, filename: str, max_slides: int = 999, user_id: Optional[str] = None) -> Tuple[List[Image.Image], List[str], Optional[str]]:
    """
    Convert PPTX slides to images using LibreOffice.
    
    This function uses a two-step approach:
    1. Convert PPTX to PDF using LibreOffice command-line interface (reuses existing PDF if available)
    2. Extract images from the PDF using existing PDF processing functionality
    
    Args:
        pptx_data: Raw bytes of the PPTX file
        filename: Original filename (used for deterministic PDF path)
        max_slides: Maximum number of slides to convert
        user_id: Optional user ID for user-specific file operations
        
    Returns:
        Tuple of (list of PIL Images, list of error messages, PDF file path or None)
    """
    errors = []
    images = []
    pdf_path = None
    
    try:
        logger.info("Converting PPTX to images (max %d slides) using LibreOffice...", max_slides)
        
        # Step 1: Convert PPTX to PDF using LibreOffice (will reuse existing PDF if available)
        pdf_data, conversion_error, pdf_path = convert_pptx_to_pdf_with_libreoffice(
            pptx_data, filename=filename, user_id=user_id, reuse_existing=True
        )
        
        if conversion_error:
            logger.error("PPTX to PDF conversion failed: %s", conversion_error)
            errors.append(conversion_error)
            return images, errors, pdf_path
        
        if not pdf_data:
            error_msg = "PPTX to PDF conversion produced no output"
            logger.error(error_msg)
            errors.append(error_msg)
            return images, errors, pdf_path
        
        if pdf_path:
            logger.info("PPTX successfully converted to PDF (reused: %s), now extracting images...", pdf_path)
        else:
            logger.info("PPTX successfully converted to PDF, now extracting images...")
        
        # Step 2: Extract images from the PDF (prefer file path if available for better performance)
        if pdf_path:
            images, extraction_errors = extract_pages_as_images(pdf_path=pdf_path, max_pages=max_slides)
        else:
            images, extraction_errors = extract_pages_as_images(pdf_data=pdf_data, max_pages=max_slides)
        
        if extraction_errors:
            logger.warning("Some errors occurred during image extraction: %s", '; '.join(extraction_errors))
            errors.extend(extraction_errors)
        
        if images:
            logger.info("Successfully extracted %d slide images from PPTX", len(images))
        else:
            error_msg = "No images could be extracted from converted PDF"
            logger.error(error_msg)
            errors.append(error_msg)
        
        return images, errors, pdf_path
        
    except Exception as e:
        logger.exception("Error processing PPTX file")
        errors.append(f"PPTX processing error: {str(e)}")
        return images, errors, pdf_path


class ImageDocumentService:
    """Service class for image-based document processing (PDF, PPTX)."""
    
    def __init__(self):
        self.max_pages = settings.MAX_PAGES_TO_PROCESS
    
    def extract_images_from_file(self, file_data: bytes, filename: str, max_pages: int = None, user_id: Optional[str] = None) -> Tuple[List[Image.Image], List[str], Optional[str]]:
        """
        Extract images from file based on file type.
        
        Args:
            file_data: Raw bytes of the file
            filename: Original filename with extension
            max_pages: Maximum number of pages/slides to extract
            user_id: Optional user ID for user-specific file operations
            
        Returns:
            Tuple of (list of PIL Images, list of error messages, PDF file path or None for PPTX files)
        """
        errors = []
        images = []
        pdf_path = None
        
        if max_pages is None:
            max_pages = self.max_pages
        
        file_ext = filename.lower().split('.')[-1]
        
        if file_ext == 'pdf':
            images, errors = extract_pages_as_images(file_data, max_pages=max_pages)
        elif file_ext == 'pptx':
            images, errors, pdf_path = convert_pptx_to_images(file_data, filename=filename, max_slides=max_pages, user_id=user_id)
        else:
            errors.append(f"Unsupported file type for image extraction: {file_ext}")
        
        return images, errors, pdf_path
    
    def extract_metadata_from_document(
        self, 
        file_data: bytes, 
        filename: str,
        metadata_options: Optional[Dict[str, List[str]]] = None,
        user_id: Optional[str] = None
    ) -> Tuple[List[PageResult], Metadata, List[str]]:
        """
        Extract metadata from image-based document (PDF or PPTX).
        
        Args:
            file_data: Raw bytes of the file
            filename: Original filename with extension
            metadata_options: Dictionary mapping category to list of available values from DB
            user_id: Optional user ID for user-specific file operations
            
        Returns:
            Tuple of (pages, metadata, errors)
        """
        errors = []
        pages = []
        
        # Extract first N pages as images
        images, extraction_errors, _ = self.extract_images_from_file(file_data, filename, max_pages=self.max_pages, user_id=user_id)
        errors.extend(extraction_errors)
        
        # Create page results
        for i in range(len(images)):
            pages.append(PageResult(
                page_number=i + 1,
                description=f"Page {i + 1} extracted successfully"
            ))
        
        # Extract metadata using Gemini with temporary images
        if images:
            filename_base = filename.rsplit('.', 1)[0]
            temp_paths = save_images_temporarily(images, filename_base, user_id=user_id)
            logger.info("Saved %d images temporarily for %s (user: %s)", len(temp_paths), filename, user_id or "anonymous")
            
            try:
                metadata, meta_error = extract_metadata_with_gemini(images, temp_paths, metadata_options=metadata_options)
                if meta_error:
                    errors.append(f"Metadata extraction error: {meta_error}")
            finally:
                cleanup_temp_files(temp_paths)
        else:
            metadata = Metadata()
            errors.append("No images extracted from file for metadata analysis")
        
        return pages, metadata, errors

    def generate_document_description(self, file_data: bytes, filename: str, user_id: Optional[str] = None) -> Tuple[str, str | None]:
        """
        Generate detailed document description by analyzing each page individually and combining results.
        
        Args:
            file_data: Raw bytes of the file
            filename: Original filename with extension
            user_id: Optional user ID for user-specific file operations
            
        Returns:
            Tuple of (description, error_message)
        """
        pdf_path = None
        pdf_dir = None
        
        try:
            # Extract ALL pages from file for comprehensive analysis
            logger.info("Extracting ALL pages from %s for individual page analysis...", filename)
            images, extraction_errors, pdf_path = self.extract_images_from_file(file_data, filename, max_pages=999, user_id=user_id)
            
            if not images:
                error_msg = "No images could be extracted from file for description analysis"
                if extraction_errors:
                    error_msg += f". Errors: {'; '.join(extraction_errors)}"
                return "", error_msg
            
            if extraction_errors:
                logger.warning("Image extraction warnings: %s", '; '.join(extraction_errors))
            
            # Save images temporarily for processing
            file_ext = filename.split('.')[-1].lower()
            filename_base = filename.rsplit('.', 1)[0]
            temp_paths = save_images_temporarily(images, f"{filename_base}_description", user_id=user_id)
            logger.info("Saved %d pages temporarily for individual analysis (user: %s)", len(temp_paths), user_id or "anonymous")
            
            try:
                logger.info("Starting individual page analysis for %d pages...", len(images))
                
                page_descriptions = []
                errors = []
                
                # Process each page individually
                for i, temp_path in enumerate(temp_paths):
                    page_number = i + 1
                    logger.debug("Analyzing page %d: %s", page_number, os.path.basename(temp_path))
                    
                    page_description, page_error = analyze_single_page(temp_path, page_number)
                    
                    if page_error:
                        logger.warning("Error analyzing page %d: %s", page_number, page_error)
                        errors.append(f"Page {page_number}: {page_error}")
                        continue
                    
                    if page_description:
                        # Clean up any markdown code block artifacts
                        cleaned_description = clean_markdown_content(page_description)
                        page_descriptions.append(cleaned_description)
                        logger.debug("Page %d analyzed successfully (%d chars)", page_number, len(cleaned_description))
                
                # Combine all page descriptions
                if page_descriptions:
                    combined_description = "\n\n".join(page_descriptions)
                    
                    logger.info("Combined analysis completed: %d chars from %d pages", len(combined_description), len(page_descriptions))
                    
                    # Return any errors as warnings, but don't fail if we got some descriptions
                    error_msg = f"Some pages had errors: {'; '.join(errors)}" if errors else None
                    return combined_description, error_msg
                else:
                    error_msg = f"No pages could be analyzed successfully. Errors: {'; '.join(errors)}"
                    return "", error_msg
                
            finally:
                # Always cleanup temporary image files
                cleanup_temp_files(temp_paths)
                
                # Cleanup PDF file if it was created (for PPTX files)
                if pdf_path:
                    cleanup_pdf_file(pdf_path)
                
        except Exception as e:
            logger.exception("Error in document description generation")
            # Still try to cleanup PDF if it exists
            if pdf_path:
                cleanup_pdf_file(pdf_path)
            return "", f"Document description error: {str(e)}"


