"""
Chunking service using Docling's hybrid chunking approach
"""
import logging
from typing import List, Dict, Any, Tuple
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
        Initialize chunking service with HybridChunker
        Note: Using a general-purpose tokenizer since Gemini embeddings don't require model-specific tokenization
        """
        # Configure max tokens for chunking
        # Gemini embeddings can handle up to 2048 tokens
        MAX_CHUNK_TOKENS = 2048
        
        logger.info(f"Initializing HybridChunker with max_tokens={MAX_CHUNK_TOKENS}")
        
        try:
            # Use a general-purpose tokenizer (BERT-based) for chunking
            # This works well for most English text and is widely compatible
            TOKENIZER_MODEL = "bert-base-uncased"
            hf_tokenizer = AutoTokenizer.from_pretrained(TOKENIZER_MODEL)
            self.tokenizer = HuggingFaceTokenizer(
                tokenizer=hf_tokenizer,
                max_tokens=MAX_CHUNK_TOKENS,
            )
            
            # Initialize HybridChunker with the tokenizer
            self.chunker = HybridChunker(
                tokenizer=self.tokenizer,
                merge_peers=True,  # Merge small peer sections together
            )
            
            logger.info(f"HybridChunker initialized successfully with {TOKENIZER_MODEL} tokenizer")
            
        except Exception as e:
            logger.error(f"Error initializing tokenizer/chunker: {e}", exc_info=True)
            # Fallback to default configuration
            self.tokenizer = None
            self.chunker = HybridChunker(merge_peers=True)
            logger.warning("Using default HybridChunker configuration")
        
        self.converter = DocumentConverter()
    
    def _merge_small_chunks(
        self, 
        chunks_list: List[Any], 
        min_tokens: int = 50
    ) -> Tuple[List[Dict[str, Any]], int]:
        """
        Merge chunks with less than min_tokens with the previous chunk
        
        Args:
            chunks_list: List of chunk objects from Docling
            min_tokens: Minimum number of tokens for a chunk (default: 50)
            
        Returns:
            Tuple of (List of merged chunk dictionaries, total_token_count)
        """
        if not chunks_list:
            return [], 0
        
        merged_chunks = []
        accumulated_text = ""
        accumulated_enriched = ""
        total_tokens = 0
        
        for i, chunk in enumerate(chunks_list):
            chunk_text = chunk.text
            contextualized_text = self.chunker.contextualize(chunk=chunk)
            
            # Count tokens for the current chunk
            if self.tokenizer:
                text_tokens = self.tokenizer.count_tokens(chunk_text)
                logger.debug(f"Chunk {i}: {text_tokens} tokens")
            else:
                # Fallback: rough estimate (1 token ≈ 4 characters)
                text_tokens = len(chunk_text) // 4
            
            # If this is the first chunk or accumulated is empty, start accumulating
            if not accumulated_text:
                accumulated_text = chunk_text
                accumulated_enriched = contextualized_text
                current_tokens = text_tokens
            # If current chunk is too small, merge with accumulated
            elif text_tokens < min_tokens:
                logger.debug(f"Merging small chunk {i} ({text_tokens} tokens) with previous")
                accumulated_text += "\n\n" + chunk_text
                accumulated_enriched += "\n\n" + contextualized_text
                current_tokens += text_tokens
            # If accumulated is ready and current chunk is large enough
            else:
                # Save the accumulated chunk
                merged_chunks.append({
                    "chunk_index": len(merged_chunks),
                    "text": accumulated_text,
                    "enriched_text": accumulated_enriched,
                })
                total_tokens += current_tokens
                
                # Start new accumulation with current chunk
                accumulated_text = chunk_text
                accumulated_enriched = contextualized_text
                current_tokens = text_tokens
        
        # Don't forget the last accumulated chunk
        if accumulated_text:
            merged_chunks.append({
                "chunk_index": len(merged_chunks),
                "text": accumulated_text,
                "enriched_text": accumulated_enriched,
            })
            total_tokens += current_tokens
        
        logger.info(f"Merged {len(chunks_list)} chunks into {len(merged_chunks)} chunks (min_tokens={min_tokens}, total_tokens={total_tokens})")
        return merged_chunks, total_tokens
    
    def chunk_text(
        self, 
        text: str, 
        metadata: Dict[str, Any] = None
    ) -> Tuple[List[Dict[str, Any]], int]:
        """
        Chunk text using Docling's hybrid chunking with context enrichment
        
        Args:
            text: Input text to chunk
            metadata: Optional metadata to include with each chunk
            
        Returns:
            Tuple of (List of chunk dictionaries with text and contextualized text, total_token_count)
        """
        try:
            if not text or not text.strip():
                logger.warning("Empty text provided for chunking")
                return [], 0
            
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
                
                # Merge chunks that are smaller than 50 tokens
                chunks, total_tokens = self._merge_small_chunks(chunks_list, min_tokens=50)
                
                # Add metadata to each chunk
                for chunk in chunks:
                    chunk["metadata"] = metadata or {}
                
                logger.info(f"Created {len(chunks)} contextualized chunks from text (with 50 token minimum, total_tokens={total_tokens})")
                return chunks, total_tokens
                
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
    ) -> Tuple[List[Dict[str, Any]], int]:
        """
        Fallback simple chunking if Docling fails
        
        Args:
            text: Input text to chunk
            metadata: Optional metadata to include with each chunk
            
        Returns:
            Tuple of (List of chunk dictionaries, total_token_count)
        """
        # Simple chunking strategy: split by paragraphs and group by token count
        MAX_TOKENS = 2048  # Match the HybridChunker setting
        
        paragraphs = text.split('\n\n')
        chunks = []
        current_chunk = []
        current_tokens = 0
        total_tokens = 0
        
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
                total_tokens += current_tokens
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
            total_tokens += current_tokens
        
        logger.info(f"Created {len(chunks)} simple chunks from text (fallback mode, total_tokens={total_tokens})")
        return chunks, total_tokens
    
    def chunk_document_from_file(
        self, 
        file_path: str, 
        metadata: Dict[str, Any] = None
    ) -> Tuple[List[Dict[str, Any]], int]:
        """
        Chunk a document file using Docling's hybrid chunking with contextualization
        
        Args:
            file_path: Path to document file
            metadata: Optional metadata to include with each chunk
            
        Returns:
            Tuple of (List of chunk dictionaries with text and contextualized text, total_token_count)
        """
        try:
            # Convert document using Docling
            result = self.converter.convert(source=file_path)
            doc = result.document
            
            # Perform hybrid chunking with automatic merging of small chunks
            chunk_iter = self.chunker.chunk(dl_doc=doc)
            chunks_list = list(chunk_iter)
            
            # Merge chunks that are smaller than 50 tokens
            chunks, total_tokens = self._merge_small_chunks(chunks_list, min_tokens=50)
            
            # Add metadata to each chunk
            for chunk in chunks:
                chunk["metadata"] = metadata or {}
            
            logger.info(f"Created {len(chunks)} contextualized chunks from file: {file_path} (with 50 token minimum, total_tokens={total_tokens})")
            return chunks, total_tokens
            
        except Exception as e:
            logger.error(f"Error chunking document from file: {e}", exc_info=True)
            return [], 0
    



# Global instance
chunking_service = ChunkingService()


