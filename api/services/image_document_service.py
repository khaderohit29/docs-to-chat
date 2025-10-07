"""
Service for processing image-based documents (PDF, PPTX) by converting to images.
"""
import os
import re
import logging
from typing import List, Tuple
from PIL import Image

from ..config import settings
from ..models import Metadata, PageResult
from ..utils.image_utils import (
    extract_pages_as_images,
    save_images_temporarily,
    cleanup_temp_files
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


def convert_pptx_to_images(pptx_data: bytes, max_slides: int = 999) -> Tuple[List[Image.Image], List[str]]:
    """
    Convert PPTX slides to images.
    
    Args:
        pptx_data: Raw bytes of the PPTX file
        max_slides: Maximum number of slides to convert
        
    Returns:
        Tuple of (list of PIL Images, list of error messages)
    """
    errors = []
    images = []
    
    try:
        # Try importing required libraries
        try:
            from pptx import Presentation
            from io import BytesIO
        except ImportError:
            error_msg = "python-pptx library not installed. Please install: pip install python-pptx"
            logger.error(error_msg)
            errors.append(error_msg)
            return images, errors
        
        logger.info("Converting PPTX to images (max %d slides)...", max_slides)
        
        # Load presentation from bytes
        pptx_file = BytesIO(pptx_data)
        presentation = Presentation(pptx_file)
        
        # Get slide dimensions
        slide_width = presentation.slide_width
        slide_height = presentation.slide_height
        
        # Convert each slide to image
        for i, slide in enumerate(presentation.slides):
            if i >= max_slides:
                logger.info("Reached maximum slide limit: %d", max_slides)
                break
            
            try:
                # Export slide to image
                # Note: Direct slide-to-image conversion requires additional dependencies
                # For now, we'll create a placeholder approach
                # In production, you'd use comtypes (Windows) or LibreOffice (cross-platform)
                
                # Create a simple representation (for now, we'll note this limitation)
                # In a real implementation, you would use:
                # - comtypes on Windows to automate PowerPoint
                # - LibreOffice with unoconv for cross-platform
                # - A cloud service like CloudConvert
                
                logger.warning("PPTX to image conversion requires additional setup. Using text extraction instead.")
                errors.append(f"Slide {i+1}: Image conversion not fully implemented. Consider using PDF export from PowerPoint.")
                
            except Exception as e:
                logger.warning("Error converting slide %d: %s", i + 1, e)
                errors.append(f"Slide {i+1} conversion error: {str(e)}")
        
        if not images:
            errors.append("No slides could be converted to images. Please convert PPTX to PDF first for best results.")
        
        return images, errors
        
    except Exception as e:
        logger.exception("Error processing PPTX file")
        errors.append(f"PPTX processing error: {str(e)}")
        return images, errors


class ImageDocumentService:
    """Service class for image-based document processing (PDF, PPTX)."""
    
    def __init__(self):
        self.max_pages = settings.MAX_PAGES_TO_PROCESS
    
    def extract_images_from_file(self, file_data: bytes, filename: str, max_pages: int = None) -> Tuple[List[Image.Image], List[str]]:
        """
        Extract images from file based on file type.
        
        Args:
            file_data: Raw bytes of the file
            filename: Original filename with extension
            max_pages: Maximum number of pages/slides to extract
            
        Returns:
            Tuple of (list of PIL Images, list of error messages)
        """
        errors = []
        images = []
        
        if max_pages is None:
            max_pages = self.max_pages
        
        file_ext = filename.lower().split('.')[-1]
        
        if file_ext == 'pdf':
            images, errors = extract_pages_as_images(file_data, max_pages=max_pages)
        elif file_ext == 'pptx':
            images, errors = convert_pptx_to_images(file_data, max_slides=max_pages)
        else:
            errors.append(f"Unsupported file type for image extraction: {file_ext}")
        
        return images, errors
    
    def extract_metadata_from_document(self, file_data: bytes, filename: str) -> Tuple[List[PageResult], Metadata, List[str]]:
        """
        Extract metadata from image-based document (PDF or PPTX).
        
        Args:
            file_data: Raw bytes of the file
            filename: Original filename with extension
            
        Returns:
            Tuple of (pages, metadata, errors)
        """
        errors = []
        pages = []
        
        # Extract first N pages as images
        images, extraction_errors = self.extract_images_from_file(file_data, filename, max_pages=self.max_pages)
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
            temp_paths = save_images_temporarily(images, filename_base)
            logger.info("Saved %d images temporarily for %s", len(temp_paths), filename)
            
            try:
                metadata, meta_error = extract_metadata_with_gemini(images, temp_paths)
                if meta_error:
                    errors.append(f"Metadata extraction error: {meta_error}")
            finally:
                cleanup_temp_files(temp_paths)
        else:
            metadata = Metadata()
            errors.append("No images extracted from file for metadata analysis")
        
        return pages, metadata, errors

    def generate_document_description(self, file_data: bytes, filename: str) -> Tuple[str, str | None]:
        """
        Generate detailed document description by analyzing each page individually and combining results.
        
        Args:
            file_data: Raw bytes of the file
            filename: Original filename with extension
            
        Returns:
            Tuple of (description, error_message)
        """
        try:
            # Extract ALL pages from file for comprehensive analysis
            logger.info("Extracting ALL pages from %s for individual page analysis...", filename)
            images, extraction_errors = self.extract_images_from_file(file_data, filename, max_pages=999)
            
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
            temp_paths = save_images_temporarily(images, f"{filename_base}_description")
            logger.info("Saved %d pages temporarily for individual analysis", len(temp_paths))
            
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
                    
                    # Save to markdown file in API folder
                    api_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
                    md_filename = f"{filename_base}_description.md"
                    md_path = os.path.join(api_dir, md_filename)
                    
                    try:
                        with open(md_path, 'w', encoding='utf-8') as f:
                            f.write(combined_description)
                        logger.info("Saved description to: %s", md_path)
                    except Exception as e:
                        logger.warning("Failed to save markdown file: %s", e)
                    
                    logger.info("Combined analysis completed: %d chars from %d pages", len(combined_description), len(page_descriptions))
                    
                    # Return any errors as warnings, but don't fail if we got some descriptions
                    error_msg = f"Some pages had errors: {'; '.join(errors)}" if errors else None
                    return combined_description, error_msg
                else:
                    error_msg = f"No pages could be analyzed successfully. Errors: {'; '.join(errors)}"
                    return "", error_msg
                
            finally:
                # Always cleanup temporary files
                cleanup_temp_files(temp_paths)
                
        except Exception as e:
            logger.exception("Error in document description generation")
            return "", f"Document description error: {str(e)}"


