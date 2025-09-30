import os
import io
from typing import List, Tuple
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
    """Save PIL Images to temporary folder in the API directory and return paths."""
    temp_paths = []
    
    # Create temp_images directory in the API folder
    api_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    temp_dir = os.path.join(api_dir, "temp_images")
    os.makedirs(temp_dir, exist_ok=True)
    
    for i, image in enumerate(images):
        temp_filename = f"{filename_base}_page_{i+1}.png"
        temp_path = os.path.join(temp_dir, temp_filename)
        
        try:
            image.save(temp_path, format="PNG")
            temp_paths.append(temp_path)
        except Exception as e:
            print(f"Failed to save image {i+1}: {str(e)}")
    
    return temp_paths


def get_temp_images(filename_base: str) -> Tuple[List[str], List[str]]:
    """Get image paths from temp_images folder for a given filename base."""
    image_paths = []
    errors = []
    
    # Get temp_images directory path
    api_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    temp_images_dir = os.path.join(api_dir, "temp_images")
    
    if not os.path.exists(temp_images_dir):
        errors.append(f"Temp images directory does not exist: {temp_images_dir}")
        return image_paths, errors
    
    # Find all images for this filename base
    try:
        for filename in os.listdir(temp_images_dir):
            if filename.startswith(filename_base) and filename.endswith('.png'):
                image_path = os.path.join(temp_images_dir, filename)
                if os.path.isfile(image_path):
                    image_paths.append(image_path)
        
        # Sort by page number to ensure correct order
        image_paths.sort(key=lambda x: int(x.split('_page_')[1].split('.')[0]) if '_page_' in x else 0)
        
    except Exception as e:
        errors.append(f"Failed to read from temp_images directory: {str(e)}")
    
    return image_paths, errors


def cleanup_temp_files(file_paths: List[str]) -> None:
    """Clean up temporary files and remove temp directory if empty."""
    temp_dir = None
    
    for path in file_paths:
        try:
            if os.path.exists(path):
                # Store the temp directory path for later cleanup
                if temp_dir is None:
                    temp_dir = os.path.dirname(path)
                os.unlink(path)
        except Exception:
            print(f"Failed to delete temporary file: {path}")
    
    # Remove the temp directory if it exists and is empty
    if temp_dir and os.path.exists(temp_dir):
        try:
            if not os.listdir(temp_dir):  # Directory is empty
                os.rmdir(temp_dir)
        except Exception:
            pass  # Ignore errors when removing directory
