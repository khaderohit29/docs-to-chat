import os
import io
import logging
import subprocess
import tempfile
import shutil
import hashlib
import time
from typing import List, Tuple, Optional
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


def extract_pages_as_images(pdf_data: bytes = None, pdf_path: str = None, max_pages: int = 2) -> tuple[List[Image.Image], List[str]]:
    """
    Extract first N pages from PDF as PIL Images.
    
    Args:
        pdf_data: PDF file as bytes (either pdf_data or pdf_path must be provided)
        pdf_path: Path to PDF file (either pdf_data or pdf_path must be provided)
        max_pages: Maximum number of pages to extract
        
    Returns:
        Tuple of (list of PIL Images, list of error messages)
    """
    images = []
    errors = []
    
    if not pdf_data and not pdf_path:
        errors.append("Either pdf_data or pdf_path must be provided")
        return images, errors
    
    try:
        if pdf_path:
            # Open PDF from file path
            doc = fitz.open(pdf_path)
        else:
            # Open PDF from bytes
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




def save_images_temporarily(images: List[Image.Image], filename_base: str, user_id: str = None) -> List[str]:
    """
    Save PIL Images to temporary folder in the API directory and return paths.
    Creates user-specific directories to prevent conflicts when multiple users process files simultaneously.
    
    Args:
        images: List of PIL Images to save
        filename_base: Base filename for the images
        user_id: Optional user ID to create user-specific directory
        
    Returns:
        List of temporary file paths
    """
    temp_paths = []
    
    # Create temp_images directory in the API folder
    api_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    
    # Create user-specific subdirectory if user_id is provided
    if user_id:
        # Sanitize user_id to be filesystem-safe
        safe_user_id = "".join(c for c in str(user_id) if c.isalnum() or c in ('-', '_'))[:50]
        temp_dir = os.path.join(api_dir, "temp_images", safe_user_id)
    else:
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


def get_temp_images(filename_base: str, user_id: str = None) -> Tuple[List[str], List[str]]:
    """
    Get image paths from temp_images folder for a given filename base.
    
    Args:
        filename_base: Base filename to search for
        user_id: Optional user ID to search in user-specific directory
        
    Returns:
        Tuple of (image_paths, errors)
    """
    image_paths: List[str] = []
    errors: List[str] = []
    
    api_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    
    # Use user-specific directory if user_id is provided
    if user_id:
        safe_user_id = "".join(c for c in str(user_id) if c.isalnum() or c in ('-', '_'))[:50]
        temp_images_dir = os.path.join(api_dir, "temp_images", safe_user_id)
    else:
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
    """
    Clean up temporary files and remove temp directory if empty.
    
    Args:
        file_paths: List of file paths to delete
    """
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


def cleanup_pdf_file(pdf_path: str) -> bool:
    """
    Clean up a single PDF file and its directory if empty.
    
    Args:
        pdf_path: Path to the PDF file to delete
        
    Returns:
        True if file was deleted successfully, False otherwise
    """
    if not pdf_path or not os.path.exists(pdf_path):
        return False
    
    try:
        pdf_dir = os.path.dirname(pdf_path)
        os.remove(pdf_path)
        logger.info("Cleaned up PDF file: %s", pdf_path)
        
        # Try to remove empty user directory
        if pdf_dir and os.path.exists(pdf_dir):
            try:
                # Check if directory is empty (only check for PDF files)
                pdf_files = [f for f in os.listdir(pdf_dir) if f.endswith('.pdf')]
                if not pdf_files:
                    # No PDF files left, try to remove directory
                    try:
                        os.rmdir(pdf_dir)
                        logger.debug("Removed empty user directory: %s", pdf_dir)
                    except OSError:
                        # Directory not empty or other error, ignore
                        pass
            except Exception as e:
                logger.debug("Failed to cleanup directory %s: %s", pdf_dir, e)
        
        return True
    except Exception as e:
        logger.warning("Failed to cleanup PDF file %s: %s", pdf_path, e)
        return False


def cleanup_old_pdfs(max_age_hours: int = 24, user_id: Optional[str] = None) -> int:
    """
    Clean up old PDF files from temp_files directory.
    
    Args:
        max_age_hours: Maximum age in hours before PDF is considered old (default: 24)
        user_id: Optional user ID to clean only user-specific directory
        
    Returns:
        Number of files deleted
    """
    api_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    base_temp_dir = os.path.join(api_dir, "temp_files")
    
    if not os.path.exists(base_temp_dir):
        return 0
    
    deleted_count = 0
    current_time = time.time()
    max_age_seconds = max_age_hours * 3600
    
    try:
        if user_id:
            # Clean only user-specific directory
            safe_user_id = "".join(c for c in str(user_id) if c.isalnum() or c in ('-', '_'))[:50]
            user_temp_dir = os.path.join(base_temp_dir, safe_user_id)
            if os.path.exists(user_temp_dir):
                directories_to_clean = [user_temp_dir]
            else:
                directories_to_clean = []
        else:
            # Clean all user directories
            directories_to_clean = [base_temp_dir]
            # Also include all user subdirectories
            if os.path.exists(base_temp_dir):
                for item in os.listdir(base_temp_dir):
                    item_path = os.path.join(base_temp_dir, item)
                    if os.path.isdir(item_path):
                        directories_to_clean.append(item_path)
        
        for directory in directories_to_clean:
            if not os.path.exists(directory):
                continue
                
            for filename in os.listdir(directory):
                if not filename.endswith('.pdf'):
                    continue
                    
                file_path = os.path.join(directory, filename)
                if not os.path.isfile(file_path):
                    continue
                
                try:
                    # Check file age
                    file_age = current_time - os.path.getmtime(file_path)
                    if file_age > max_age_seconds:
                        os.remove(file_path)
                        deleted_count += 1
                        logger.debug("Deleted old PDF: %s (age: %.1f hours)", file_path, file_age / 3600)
                except Exception as e:
                    logger.debug("Failed to delete old PDF %s: %s", file_path, e)
            
            # Remove empty directories
            try:
                if directory != base_temp_dir and os.path.exists(directory) and not os.listdir(directory):
                    os.rmdir(directory)
            except Exception:
                pass
        
        if deleted_count > 0:
            logger.info("Cleaned up %d old PDF files", deleted_count)
        
    except Exception as e:
        logger.warning("Error during PDF cleanup: %s", e)
    
    return deleted_count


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


def get_pdf_path_for_pptx(pptx_data: bytes, filename: str, user_id: Optional[str] = None) -> str:
    """
    Generate a deterministic PDF path for a PPTX file.
    Uses content hash to ensure same file gets same path.
    
    Args:
        pptx_data: Raw bytes of the PPTX file
        filename: Original filename
        user_id: Optional user ID for user-specific directory
        
    Returns:
        Path where PDF should be stored
    """
    api_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    base_temp_dir = os.path.join(api_dir, "temp_files")
    
    # Create user-specific subdirectory if provided
    if user_id:
        safe_user_id = "".join(c for c in str(user_id) if c.isalnum() or c in ('-', '_'))[:50]
        user_temp_dir = os.path.join(base_temp_dir, safe_user_id)
        os.makedirs(user_temp_dir, exist_ok=True)
        pdf_dir = user_temp_dir
    else:
        os.makedirs(base_temp_dir, exist_ok=True)
        pdf_dir = base_temp_dir
    
    # Generate deterministic filename based on content hash and original filename
    content_hash = hashlib.md5(pptx_data).hexdigest()[:16]
    safe_filename = "".join(c for c in filename if c.isalnum() or c in ('-', '_', '.'))[:100]
    pdf_filename = f"{safe_filename}_{content_hash}.pdf"
    pdf_path = os.path.join(pdf_dir, pdf_filename)
    
    return pdf_path


def convert_pptx_to_pdf_with_libreoffice(
    pptx_data: bytes, 
    filename: str = "document.pptx",
    user_id: Optional[str] = None,
    reuse_existing: bool = True
) -> Tuple[bytes | None, str | None, Optional[str]]:
    """
    Convert PPTX to PDF using LibreOffice command-line interface.
    Saves PDF with deterministic filename for reuse across multiple operations.
    Creates user-specific temporary directories to prevent conflicts.
    Uses project-relative directory instead of system temp for cloud deployment compatibility.
    
    Args:
        pptx_data: Raw bytes of the PPTX file
        filename: Original filename (used for deterministic path generation)
        user_id: Optional user ID to create user-specific temp directory
        reuse_existing: If True, check for existing PDF before converting
        
    Returns:
        Tuple of (PDF bytes or None, error message or None, PDF file path or None)
    """
    temp_dir = None
    temp_pptx_path = None
    pdf_path = None
    
    try:
        # Get deterministic PDF path
        pdf_path = get_pdf_path_for_pptx(pptx_data, filename, user_id)
        
        # Check if PDF already exists and is valid
        if reuse_existing and os.path.exists(pdf_path):
            try:
                # Verify PDF is valid by trying to open it
                with open(pdf_path, 'rb') as f:
                    pdf_data = f.read()
                
                # Quick validation: check if it's a valid PDF
                if pdf_data.startswith(b'%PDF'):
                    logger.info("Reusing existing PDF: %s", pdf_path)
                    return pdf_data, None, pdf_path
                else:
                    logger.warning("Existing PDF file appears corrupted, regenerating...")
                    os.remove(pdf_path)
            except Exception as e:
                logger.warning("Failed to read existing PDF, regenerating: %s", e)
                try:
                    os.remove(pdf_path)
                except Exception:
                    pass
        
        # Find LibreOffice executable
        soffice_path = find_libreoffice_executable()
        if not soffice_path:
            return None, "LibreOffice not found. Please install LibreOffice or ensure it's in your PATH.", None
        
        logger.info("Using LibreOffice at: %s", soffice_path)
        
        # Create temporary directory for conversion process
        api_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        base_temp_dir = os.path.join(api_dir, "temp_files")
        os.makedirs(base_temp_dir, exist_ok=True)
        
        # Create user-specific subdirectory if provided
        if user_id:
            safe_user_id = "".join(c for c in str(user_id) if c.isalnum() or c in ('-', '_'))[:50]
            user_temp_dir = os.path.join(base_temp_dir, safe_user_id)
            os.makedirs(user_temp_dir, exist_ok=True)
            # Create unique subdirectory for this conversion
            temp_dir = tempfile.mkdtemp(prefix='pptx_convert_', dir=user_temp_dir)
        else:
            # Create unique subdirectory in base temp
            temp_dir = tempfile.mkdtemp(prefix='pptx_convert_', dir=base_temp_dir)
        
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
            return None, error_msg, None
        
        # Read the generated PDF from temp directory
        temp_pdf_path = os.path.join(temp_dir, 'input.pdf')
        if not os.path.exists(temp_pdf_path):
            return None, "PDF file was not generated by LibreOffice", None
        
        # Copy PDF to persistent location
        try:
            # Ensure parent directory exists
            os.makedirs(os.path.dirname(pdf_path), exist_ok=True)
            
            # Copy PDF to persistent location
            shutil.copy2(temp_pdf_path, pdf_path)
            logger.info("PDF saved to persistent location: %s", pdf_path)
            
            # Read PDF data
            with open(pdf_path, 'rb') as f:
                pdf_data = f.read()
            
            logger.info("PPTX successfully converted to PDF (%d bytes)", len(pdf_data))
            return pdf_data, None, pdf_path
            
        except Exception as e:
            logger.error("Failed to save PDF to persistent location: %s", e)
            # Fallback: read from temp location
            with open(temp_pdf_path, 'rb') as f:
                pdf_data = f.read()
            return pdf_data, None, None
        
    except subprocess.TimeoutExpired:
        return None, "LibreOffice conversion timed out after 2 minutes", None
    except Exception as e:
        logger.exception("Error converting PPTX to PDF")
        return None, f"PPTX to PDF conversion error: {str(e)}", None
    finally:
        # Clean up temporary conversion directory (but keep the persistent PDF)
        if temp_dir and os.path.exists(temp_dir):
            try:
                shutil.rmtree(temp_dir)
            except Exception as e:
                logger.debug("Failed to clean up temporary directory: %s", e)
