"""
Embedding service using BGE-base-english model
"""
import logging
from typing import List, Optional
import numpy as np
from sentence_transformers import SentenceTransformer
from api.config import settings

logger = logging.getLogger(__name__)


class EmbeddingService:
    """Service for generating text embeddings using BGE model"""
    
    def __init__(self):
        self.model: Optional[SentenceTransformer] = None
        self.model_name = settings.EMBEDDING_MODEL
        self.dimension = settings.EMBEDDING_DIMENSION
    
    def _load_model(self):
        """Lazy load the embedding model"""
        if self.model is None:
            try:
                logger.info(f"Loading embedding model: {self.model_name}")
                self.model = SentenceTransformer(self.model_name)
                logger.info("Embedding model loaded successfully")
            except Exception as e:
                logger.error(f"Failed to load embedding model: {e}")
                raise
    
    def generate_embedding(self, text: str) -> List[float]:
        """
        Generate embedding for a single text
        
        Args:
            text: Input text to generate embedding for
            
        Returns:
            List of floats representing the embedding vector
        """
        self._load_model()
        
        if not text or not text.strip():
            logger.warning("Empty text provided for embedding generation")
            return [0.0] * self.dimension
        
        try:
            # For BGE models, add instruction prefix for better retrieval
            instruction_text = f"Represent this document for retrieval: {text}"
            
            # Generate embedding
            embedding = self.model.encode(
                instruction_text,
                normalize_embeddings=True,
                show_progress_bar=False
            )
            
            # Convert to list and ensure correct dimension
            embedding_list = embedding.tolist()
            
            if len(embedding_list) != self.dimension:
                logger.error(
                    f"Embedding dimension mismatch: expected {self.dimension}, "
                    f"got {len(embedding_list)}"
                )
                return [0.0] * self.dimension
            
            return embedding_list
            
        except Exception as e:
            logger.error(f"Error generating embedding: {e}")
            # Return zero vector on error
            return [0.0] * self.dimension
    
    def generate_embeddings_batch(self, texts: List[str]) -> List[List[float]]:
        """
        Generate embeddings for multiple texts in batch
        
        Args:
            texts: List of input texts
            
        Returns:
            List of embedding vectors
        """
        self._load_model()
        
        if not texts:
            return []
        
        try:
            # Add instruction prefix for all texts
            instruction_texts = [
                f"Represent this document for retrieval: {text}" 
                for text in texts
            ]
            
            embeddings = self.model.encode(
                instruction_texts,
                normalize_embeddings=True,
                show_progress_bar=False,
                batch_size=32
            )
            
            return [emb.tolist() for emb in embeddings]
            
        except Exception as e:
            logger.error(f"Error generating batch embeddings: {e}")
            return [[0.0] * self.dimension for _ in texts]
    
    def compute_similarity(
        self, 
        embedding1: List[float], 
        embedding2: List[float]
    ) -> float:
        """
        Compute cosine similarity between two embeddings
        
        Args:
            embedding1: First embedding vector
            embedding2: Second embedding vector
            
        Returns:
            Cosine similarity score between -1 and 1
        """
        try:
            vec1 = np.array(embedding1)
            vec2 = np.array(embedding2)
            
            # Compute cosine similarity
            similarity = np.dot(vec1, vec2) / (
                np.linalg.norm(vec1) * np.linalg.norm(vec2)
            )
            
            return float(similarity)
            
        except Exception as e:
            logger.error(f"Error computing similarity: {e}")
            return 0.0


# Global instance
embedding_service = EmbeddingService()


