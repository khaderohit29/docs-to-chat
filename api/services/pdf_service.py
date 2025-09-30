import os
import re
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
        
        # Extract metadata using Gemini with temporary images
        if images:
            filename_base = filename.replace('.pdf', '')
            temp_paths = save_images_temporarily(images, filename_base)
            print(f"📁 Saved {len(temp_paths)} images temporarily for {filename}")
            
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

    def generate_document_description(self, pdf_data: bytes, filename: str) -> Tuple[str, str | None]:
        """Generate detailed document description by analyzing each page individually and combining results."""
        try:
            # Extract ALL pages from PDF for comprehensive analysis
            print(f"📄 Extracting ALL pages from {filename} for individual page analysis...")
            images, extraction_errors = extract_pages_as_images(pdf_data, max_pages=999)
            
            if not images:
                error_msg = "No images could be extracted from PDF for description analysis"
                if extraction_errors:
                    error_msg += f". Errors: {'; '.join(extraction_errors)}"
                return "", error_msg
            
            if extraction_errors:
                print(f"⚠️  Image extraction warnings: {'; '.join(extraction_errors)}")
            
            # Save images temporarily for processing
            filename_base = filename.replace('.pdf', '') if filename.endswith('.pdf') else filename
            temp_paths = save_images_temporarily(images, f"{filename_base}_description")
            print(f"📁 Saved {len(temp_paths)} pages temporarily for individual analysis")
            
            try:
                print(f"📄 Starting individual page analysis for {len(images)} pages...")
                
                page_descriptions = []
                errors = []
                
                # Process each page individually
                for i, temp_path in enumerate(temp_paths):
                    page_number = i + 1
                    print(f"  🔍 Analyzing page {page_number}: {os.path.basename(temp_path)}")
                    
                    page_description, page_error = analyze_single_page(temp_path, page_number)
                    
                    if page_error:
                        print(f"  ❌ Error analyzing page {page_number}: {page_error}")
                        errors.append(f"Page {page_number}: {page_error}")
                        continue
                    
                    if page_description:
                        # Clean up any markdown code block artifacts
                        cleaned_description = clean_markdown_content(page_description)
                        page_descriptions.append(cleaned_description)
                        print(f"  ✅ Page {page_number} analyzed successfully ({len(cleaned_description)} characters)")
                
                # Combine all page descriptions
                if page_descriptions:
                    combined_description = "\n\n".join(page_descriptions)
                    
                    # Save to markdown file in API folder
                    api_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
                    md_filename = f"{filename.replace('.pdf', '')}_description.md"
                    md_path = os.path.join(api_dir, md_filename)
                    
                    try:
                        with open(md_path, 'w', encoding='utf-8') as f:
                            f.write(combined_description)
                        print(f"📄 Saved description to: {md_path}")
                    except Exception as e:
                        print(f"⚠️ Failed to save markdown file: {e}")
                    
                    print(f"✅ Combined analysis completed! Total: {len(combined_description)} characters from {len(page_descriptions)} pages")
                    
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
            print(f"❌ Error in document description generation: {e}")
            return "", f"Document description error: {str(e)}"
