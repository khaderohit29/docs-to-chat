"""
Chunking service using Docling's hierarchical chunking approach
"""
import logging
from typing import List, Dict, Any
import tempfile
import os
from pathlib import Path
from docling.document_converter import DocumentConverter
from docling.chunking import HierarchicalChunker
from api.config import settings

logger = logging.getLogger(__name__)


class ChunkingService:
    """Service for chunking documents using Docling's hybrid chunking"""
    
    def __init__(self, use_overlap: bool = False):
        """
        Initialize chunking service
        
        Args:
            use_overlap: If True, use HierarchicalChunker with overlap.
                        If False, use HierarchicalChunker without overlap (simpler, better for large chunks)
        """
        # Use MUCH larger chunks - the issue is that HybridChunker over-splits
        # HierarchicalChunker respects document structure better for large chunks
        MAX_CHUNK_TOKENS = 8000  # Very large chunks - about 2-3 pages
        
        logger.info(f"Initializing HierarchicalChunker with max_tokens={MAX_CHUNK_TOKENS}")
        
        # Always use HierarchicalChunker (better for large chunks)
        # HybridChunker applies tokenization refinements that can over-split
        self.chunker = HierarchicalChunker(
            tokenizer=settings.EMBEDDING_MODEL,  # Use BGE model
            max_tokens=MAX_CHUNK_TOKENS,
            include_metadata=True,
            merge_peers=True,  # Merge peer sections together
            overlap=200 if use_overlap else 0
        )
        
        overlap_msg = f", overlap=200" if use_overlap else " (no overlap)"
        logger.info(f"HierarchicalChunker initialized with {settings.EMBEDDING_MODEL}, max_tokens={MAX_CHUNK_TOKENS}{overlap_msg}")
        
        self.converter = DocumentConverter()
        self.use_overlap = use_overlap
    
    def chunk_text(
        self, 
        text: str, 
        metadata: Dict[str, Any] = None
    ) -> List[Dict[str, Any]]:
        """
        Chunk text using Docling's hybrid chunking with context enrichment
        
        Args:
            text: Input text to chunk
            metadata: Optional metadata to include with each chunk
            
        Returns:
            List of chunk dictionaries with text and enriched_text
        """
        try:
            if not text or not text.strip():
                logger.warning("Empty text provided for chunking")
                return []
            
            # Create a temporary markdown file to process with Docling
            with tempfile.NamedTemporaryFile(mode='w', suffix='.md', delete=False, encoding='utf-8') as tmp_file:
                tmp_file.write(text)
                tmp_file_path = tmp_file.name
            
            try:
                # Convert the markdown file to a DoclingDocument
                result = self.converter.convert(source=tmp_file_path)
                doc = result.document
                
                # Apply hybrid chunking
                chunk_iter = self.chunker.chunk(dl_doc=doc)
                
                chunks = []
                for i, chunk in enumerate(chunk_iter):
                    # Get context-enriched text using contextualize
                    enriched_text = self.chunker.contextualize(chunk=chunk)
                    
                    chunk_data = {
                        "chunk_index": i,
                        "text": chunk.text,
                        "enriched_text": enriched_text,  # Context-enriched version
                        "metadata": metadata or {}
                    }
                    
                    chunks.append(chunk_data)
                
                logger.info(f"Created {len(chunks)} enriched chunks from text")
                return chunks
                
            finally:
                # Clean up temporary file
                try:
                    os.unlink(tmp_file_path)
                except Exception as e:
                    logger.warning(f"Failed to delete temp file: {e}")
            
        except Exception as e:
            logger.error(f"Error chunking text with Docling: {e}", exc_info=True)
            
            # Fallback: use simple paragraph-based chunking
            logger.info("Falling back to simple chunking")
            return self._simple_chunk_text(text, metadata)
    
    def _simple_chunk_text(
        self, 
        text: str, 
        metadata: Dict[str, Any] = None
    ) -> List[Dict[str, Any]]:
        """
        Fallback simple chunking if Docling fails
        
        Args:
            text: Input text to chunk
            metadata: Optional metadata to include with each chunk
            
        Returns:
            List of chunk dictionaries
        """
        # Simple chunking strategy: split by paragraphs and group by token count
        # BGE models can handle longer contexts, so we use a larger token count
        MAX_TOKENS = 8000  # Match the HybridChunker setting
        
        paragraphs = text.split('\n\n')
        chunks = []
        current_chunk = []
        current_tokens = 0
        
        for para in paragraphs:
            if not para.strip():
                continue
            
            # Rough token count (1 token ≈ 4 characters for English)
            para_tokens = len(para) // 4
            
            if current_tokens + para_tokens > MAX_TOKENS and current_chunk:
                # Save current chunk
                chunk_text = '\n\n'.join(current_chunk)
                chunks.append({
                    "chunk_index": len(chunks),
                    "text": chunk_text,
                    "enriched_text": chunk_text,
                    "metadata": metadata or {}
                })
                current_chunk = [para]
                current_tokens = para_tokens
            else:
                current_chunk.append(para)
                current_tokens += para_tokens
        
        # Add remaining chunk
        if current_chunk:
            chunk_text = '\n\n'.join(current_chunk)
            chunks.append({
                "chunk_index": len(chunks),
                "text": chunk_text,
                "enriched_text": chunk_text,
                "metadata": metadata or {}
            })
        
        logger.info(f"Created {len(chunks)} simple chunks from text")
        return chunks
    
    def chunk_document_from_file(
        self, 
        file_path: str, 
        metadata: Dict[str, Any] = None
    ) -> List[Dict[str, Any]]:
        """
        Chunk a document file using Docling's hybrid chunking
        
        Args:
            file_path: Path to document file
            metadata: Optional metadata to include with each chunk
            
        Returns:
            List of chunk dictionaries with text and metadata
        """
        try:
            # Convert document using Docling
            converter = DocumentConverter()
            result = converter.convert(source=file_path)
            doc = result.document
            
            # Perform hybrid chunking
            chunk_iter = self.chunker.chunk(dl_doc=doc)
            
            chunks = []
            for i, chunk in enumerate(chunk_iter):
                # Get context-enriched text
                enriched_text = self.chunker.contextualize(chunk=chunk)
                
                chunk_data = {
                    "chunk_index": i,
                    "text": chunk.text,
                    "enriched_text": enriched_text,
                    "metadata": metadata or {}
                }
                
                chunks.append(chunk_data)
            
            logger.info(f"Created {len(chunks)} chunks from file: {file_path}")
            return chunks
            
        except Exception as e:
            logger.error(f"Error chunking document from file: {e}", exc_info=True)
            return []
    



# Global instance
chunking_service = ChunkingService()


