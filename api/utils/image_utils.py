import os
import io
import tempfile
from typing import List
from PIL import Image
import fitz


def resize_image(image: Image.Image, max_side_px: int = 1600) -> Image.Image:
    """Resize image to fit within max_side_px while maintaining aspect ratio."""
    width, height = image.size
    max_dimension = max(width, height)
    
    if max_dimension <= max_side_px:
        return image
    
    scale = max_side_px / max_dimension
    new_width = int(width * scale)
    new_height = int(height * scale)
    
    return image.resize((new_width, new_height), Image.LANCZOS)


def pdf_page_to_pil(page: fitz.Page, dpi: int = 200) -> Image.Image:
    """Convert PDF page to PIL Image with specified DPI."""
    zoom = dpi / 72.0
    mat = fitz.Matrix(zoom, zoom)
    pix = page.get_pixmap(matrix=mat, alpha=False)
    img_data = pix.tobytes("png")
    return Image.open(io.BytesIO(img_data))


def extract_pages_as_images(pdf_data: bytes, max_pages: int = 2) -> tuple[List[Image.Image], List[str]]:
    """Extract first N pages from PDF as PIL Images."""
    images = []
    errors = []
    
    try:
        doc = fitz.open(stream=pdf_data, filetype="pdf")
        total_pages = len(doc)
        pages_to_process = min(max_pages, total_pages)
        
        for i in range(pages_to_process):
            try:
                page = doc.load_page(i)
                pil_image = pdf_page_to_pil(page)
                # Resize to prevent issues with large images
                pil_image = resize_image(pil_image, max_side_px=1600)
                images.append(pil_image)
            except Exception as e:
                errors.append(f"Failed to process page {i+1}: {str(e)}")
        
        doc.close()
        
    except Exception as e:
        errors.append(f"Failed to open PDF: {str(e)}")
    
    return images, errors


def save_images_temporarily(images: List[Image.Image], filename_base: str) -> List[str]:
    """Save PIL Images to temporary files and return paths."""
    temp_paths = []
    
    for i, image in enumerate(images):
        with tempfile.NamedTemporaryFile(
            suffix=f"_{filename_base}_page_{i+1}.png", 
            delete=False
        ) as temp_file:
            image.save(temp_file.name, format="PNG")
            temp_paths.append(temp_file.name)
    
    return temp_paths


def cleanup_temp_files(file_paths: List[str]) -> None:
    """Clean up temporary files."""
    for path in file_paths:
        try:
            if os.path.exists(path):
                os.unlink(path)
        except Exception:
            print(f"Failed to delete temporary file: {path}")
