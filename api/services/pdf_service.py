from typing import List, Tuple
from PIL import Image

from ..config import settings
from ..models import Metadata, PageResult
from ..utils.image_utils import (
    extract_pages_as_images, 
    save_images_temporarily, 
    cleanup_temp_files
)
from .gemini_service import extract_metadata_with_gemini


class PDFService:
    """Service class for PDF processing and metadata extraction."""
    
    def __init__(self):
        self.max_pages = settings.MAX_PAGES_TO_PROCESS
    
    def extract_metadata_from_pdf(self, pdf_data: bytes, filename: str) -> Tuple[List[PageResult], Metadata, List[str]]:
        """
        Extract metadata from PDF file.
        
        Returns:
            Tuple of (pages, metadata, errors)
        """
        errors = []
        pages = []
        
        # Extract first N pages as images
        images, extraction_errors = extract_pages_as_images(pdf_data, max_pages=self.max_pages)
        errors.extend(extraction_errors)
        
        # Create page results
        for i in range(len(images)):
            pages.append(PageResult(
                page_number=i + 1,
                description=f"Page {i + 1} extracted successfully"
            ))
        
        # Extract metadata using Gemini
        if images:
            temp_paths = save_images_temporarily(images, filename.replace('.pdf', ''))
            try:
                metadata, meta_error = extract_metadata_with_gemini(images, temp_paths)
                if meta_error:
                    errors.append(f"Metadata extraction error: {meta_error}")
            finally:
                cleanup_temp_files(temp_paths)
        else:
            metadata = Metadata()
            errors.append("No images extracted from PDF for metadata analysis")
        
        return pages, metadata, errors
