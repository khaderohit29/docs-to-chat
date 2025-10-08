import os
import io
import logging
import subprocess
import tempfile
import shutil
from typing import List, Tuple
from PIL import Image
import fitz


logger = logging.getLogger(__name__)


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
                msg = f"Failed to process page {i+1}: {str(e)}"
                logger.warning(msg)
                errors.append(msg)
        
        doc.close()
        
    except Exception as e:
        msg = f"Failed to open PDF: {str(e)}"
        logger.error(msg)
        errors.append(msg)
    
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
            logger.warning("Failed to save image %d: %s", i+1, e)
    
    return temp_paths


def get_temp_images(filename_base: str) -> Tuple[List[str], List[str]]:
    """Get image paths from temp_images folder for a given filename base."""
    image_paths: List[str] = []
    errors: List[str] = []
    
    api_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    temp_images_dir = os.path.join(api_dir, "temp_images")
    
    if not os.path.exists(temp_images_dir):
        msg = f"Temp images directory does not exist: {temp_images_dir}"
        logger.debug(msg)
        errors.append(msg)
        return image_paths, errors
    
    try:
        for filename in os.listdir(temp_images_dir):
            if filename.startswith(filename_base) and filename.endswith('.png'):
                image_path = os.path.join(temp_images_dir, filename)
                if os.path.isfile(image_path):
                    image_paths.append(image_path)
        image_paths.sort(key=lambda x: int(x.split('_page_')[1].split('.')[0]) if '_page_' in x else 0)
    except Exception as e:
        msg = f"Failed to read from temp_images directory: {str(e)}"
        logger.warning(msg)
        errors.append(msg)
    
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
            logger.debug("Failed to delete temporary file: %s", path)
    
    # Remove the temp directory if it exists and is empty
    if temp_dir and os.path.exists(temp_dir):
        try:
            if not os.listdir(temp_dir):  # Directory is empty
                os.rmdir(temp_dir)
        except Exception:
            # ignore removal errors
            logger.debug("Failed to remove temp directory: %s", temp_dir)


def find_libreoffice_executable() -> str | None:
    """Find LibreOffice executable path based on the operating system."""
    possible_paths = []
    
    if os.name == 'nt':  # Windows
        possible_paths = [
            r'C:\Program Files\LibreOffice\program\soffice.exe',
            r'C:\Program Files (x86)\LibreOffice\program\soffice.exe',
            r'C:\Program Files\LibreOffice\program\soffice.com',
            r'C:\Program Files (x86)\LibreOffice\program\soffice.com',
        ]
    else:  # Linux/Mac
        possible_paths = [
            '/usr/bin/soffice',
            '/usr/local/bin/soffice',
            '/usr/bin/libreoffice',
            '/usr/local/bin/libreoffice',
            '/Applications/LibreOffice.app/Contents/MacOS/soffice',
        ]
    
    # Check if soffice is in PATH
    soffice_path = shutil.which('soffice')
    if soffice_path:
        return soffice_path
    
    # Check known paths
    for path in possible_paths:
        if os.path.exists(path):
            return path
    
    return None


def convert_pptx_to_pdf_with_libreoffice(pptx_data: bytes) -> Tuple[bytes | None, str | None]:
    """
    Convert PPTX to PDF using LibreOffice command-line interface.
    
    Args:
        pptx_data: Raw bytes of the PPTX file
        
    Returns:
        Tuple of (PDF bytes or None, error message or None)
    """
    temp_dir = None
    temp_pptx_path = None
    
    try:
        # Find LibreOffice executable
        soffice_path = find_libreoffice_executable()
        if not soffice_path:
            return None, "LibreOffice not found. Please install LibreOffice or ensure it's in your PATH."
        
        logger.info("Using LibreOffice at: %s", soffice_path)
        
        # Create temporary directory
        temp_dir = tempfile.mkdtemp(prefix='pptx_convert_')
        
        # Save PPTX to temporary file
        temp_pptx_path = os.path.join(temp_dir, 'input.pptx')
        with open(temp_pptx_path, 'wb') as f:
            f.write(pptx_data)
        
        logger.info("Converting PPTX to PDF using LibreOffice...")
        
        # Run LibreOffice conversion
        # --headless: run without GUI
        # --convert-to pdf: convert to PDF format
        # --outdir: output directory
        cmd = [
            soffice_path,
            '--headless',
            '--convert-to',
            'pdf',
            '--outdir',
            temp_dir,
            temp_pptx_path
        ]
        
        result = subprocess.run(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=120,  # 2 minute timeout
            text=True
        )
        
        if result.returncode != 0:
            error_msg = f"LibreOffice conversion failed (exit code {result.returncode})"
            if result.stderr:
                error_msg += f": {result.stderr}"
            logger.error(error_msg)
            return None, error_msg
        
        # Read the generated PDF
        pdf_path = os.path.join(temp_dir, 'input.pdf')
        if not os.path.exists(pdf_path):
            return None, "PDF file was not generated by LibreOffice"
        
        with open(pdf_path, 'rb') as f:
            pdf_data = f.read()
        
        logger.info("PPTX successfully converted to PDF (%d bytes)", len(pdf_data))
        return pdf_data, None
        
    except subprocess.TimeoutExpired:
        return None, "LibreOffice conversion timed out after 2 minutes"
    except Exception as e:
        logger.exception("Error converting PPTX to PDF")
        return None, f"PPTX to PDF conversion error: {str(e)}"
    finally:
        # Clean up temporary files
        if temp_dir and os.path.exists(temp_dir):
            try:
                shutil.rmtree(temp_dir)
            except Exception as e:
                logger.debug("Failed to clean up temporary directory: %s", e)
