"""
Chunking service using Docling's hybrid chunking approach
"""
import logging
from typing import List, Dict, Any
import tempfile
import os
from pathlib import Path
from docling.document_converter import DocumentConverter
from docling.chunking import HybridChunker
from docling_core.transforms.chunker.tokenizer.huggingface import HuggingFaceTokenizer
from transformers import AutoTokenizer
from api.config import settings

logger = logging.getLogger(__name__)


class ChunkingService:
    """Service for chunking documents using Docling's hybrid chunking"""
    
    def __init__(self):
        """
        Initialize chunking service with HybridChunker and HuggingFace tokenizer
        """
        # Configure the embedding model and max tokens
        # BGE models can handle longer contexts
        EMBED_MODEL_ID = settings.EMBEDDING_MODEL  # e.g., "BAAI/bge-small-en-v1.5"
        MAX_CHUNK_TOKENS = 2048  # Optimal token size for embedding models
        
        logger.info(f"Initializing HybridChunker with model={EMBED_MODEL_ID}, max_tokens={MAX_CHUNK_TOKENS}")
        
        try:
            # Set up HuggingFace tokenizer wrapper
            hf_tokenizer = AutoTokenizer.from_pretrained(EMBED_MODEL_ID)
            self.tokenizer = HuggingFaceTokenizer(
                tokenizer=hf_tokenizer,
                max_tokens=MAX_CHUNK_TOKENS,
            )
            
            # Initialize HybridChunker with the tokenizer
            self.chunker = HybridChunker(
                tokenizer=self.tokenizer,
                merge_peers=True,  # Merge small peer sections together
            )
            
            logger.info(f"HybridChunker initialized successfully with merge_peers=True")
            
        except Exception as e:
            logger.error(f"Error initializing tokenizer/chunker: {e}", exc_info=True)
            # Fallback to default configuration
            self.tokenizer = None
            self.chunker = HybridChunker(merge_peers=True)
            logger.warning("Using default HybridChunker configuration")
        
        self.converter = DocumentConverter()
    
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
            List of chunk dictionaries with text and contextualized text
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
                
                # Apply hybrid chunking - this merges small chunks automatically
                chunk_iter = self.chunker.chunk(dl_doc=doc)
                chunks_list = list(chunk_iter)
                
                chunks = []
                for i, chunk in enumerate(chunks_list):
                    # Get the original chunk text
                    chunk_text = chunk.text
                    
                    # Get context-enriched text using contextualize
                    # This adds hierarchical context from parent sections
                    contextualized_text = self.chunker.contextualize(chunk=chunk)
                    
                    # Count tokens if tokenizer is available
                    if self.tokenizer:
                        text_tokens = self.tokenizer.count_tokens(chunk_text)
                        context_tokens = self.tokenizer.count_tokens(contextualized_text)
                        logger.debug(f"Chunk {i}: text={text_tokens} tokens, contextualized={context_tokens} tokens")
                    
                    chunk_data = {
                        "chunk_index": i,
                        "text": chunk_text,  # Original chunk text
                        "enriched_text": contextualized_text,  # Contextualized version for embedding/storage
                        "metadata": metadata or {}
                    }
                    
                    chunks.append(chunk_data)
                
                logger.info(f"Created {len(chunks)} contextualized chunks from text (merge_peers=True applied)")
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
        MAX_TOKENS = 1024  # Match the HybridChunker setting
        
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
                    "enriched_text": chunk_text,  # No contextualization in fallback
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
                "enriched_text": chunk_text,  # No contextualization in fallback
                "metadata": metadata or {}
            })
        
        logger.info(f"Created {len(chunks)} simple chunks from text (fallback mode)")
        return chunks
    
    def chunk_document_from_file(
        self, 
        file_path: str, 
        metadata: Dict[str, Any] = None
    ) -> List[Dict[str, Any]]:
        """
        Chunk a document file using Docling's hybrid chunking with contextualization
        
        Args:
            file_path: Path to document file
            metadata: Optional metadata to include with each chunk
            
        Returns:
            List of chunk dictionaries with text and contextualized text
        """
        try:
            # Convert document using Docling
            result = self.converter.convert(source=file_path)
            doc = result.document
            
            # Perform hybrid chunking with automatic merging of small chunks
            chunk_iter = self.chunker.chunk(dl_doc=doc)
            chunks_list = list(chunk_iter)
            
            chunks = []
            for i, chunk in enumerate(chunks_list):
                # Get the original chunk text
                chunk_text = chunk.text
                
                # Get context-enriched text using contextualize
                # This adds hierarchical context from parent sections
                contextualized_text = self.chunker.contextualize(chunk=chunk)
                
                # Count tokens if tokenizer is available
                if self.tokenizer:
                    text_tokens = self.tokenizer.count_tokens(chunk_text)
                    context_tokens = self.tokenizer.count_tokens(contextualized_text)
                    logger.debug(f"Chunk {i}: text={text_tokens} tokens, contextualized={context_tokens} tokens")
                
                chunk_data = {
                    "chunk_index": i,
                    "text": chunk_text,  # Original chunk text
                    "enriched_text": contextualized_text,  # Contextualized version for embedding/storage
                    "metadata": metadata or {}
                }
                
                chunks.append(chunk_data)
            
            logger.info(f"Created {len(chunks)} contextualized chunks from file: {file_path}")
            return chunks
            
        except Exception as e:
            logger.error(f"Error chunking document from file: {e}", exc_info=True)
            return []
    



# Global instance
chunking_service = ChunkingService()


