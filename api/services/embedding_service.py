"""
Embedding service using Gemini embeddings
"""
import logging
from typing import List, Optional
import numpy as np
from google import genai
from google.genai import types
from api.config import settings

logger = logging.getLogger(__name__)


class EmbeddingService:
    """Service for generating text embeddings using Gemini API"""
    
    def __init__(self):
        self.client: Optional[genai.Client] = None
        self.model_name = settings.EMBEDDING_MODEL
        self.dimension = settings.EMBEDDING_DIMENSION
    
    def _ensure_client(self):
        """Lazy load the Gemini client"""
        if self.client is None:
            try:
                api_key = settings.GOOGLE_API_KEY
                if not api_key:
                    raise RuntimeError(
                        "GOOGLE_API_KEY environment variable is not set. "
                        "Get your API key from: https://aistudio.google.com/app/apikey"
                    )
                logger.info(f"Initializing Gemini client for embedding model: {self.model_name}")
                self.client = genai.Client(api_key=api_key)
                logger.info("Gemini client initialized successfully")
            except Exception as e:
                logger.error(f"Failed to initialize Gemini client: {e}")
                raise
    
    def generate_embedding(self, text: str) -> List[float]:
        """
        Generate embedding for a single text using Gemini
        
        Args:
            text: Input text to generate embedding for
            
        Returns:
            List of floats representing the embedding vector
        """
        self._ensure_client()
        
        if not text or not text.strip():
            logger.warning("Empty text provided for embedding generation")
            return [0.0] * self.dimension
        
        try:
            # Generate embedding using Gemini API
            result = self.client.models.embed_content(
                model=self.model_name,
                contents=text,
                config=types.EmbedContentConfig(output_dimensionality=self.dimension)
            )
            
            # Extract embedding values
            if result.embeddings and len(result.embeddings) > 0:
                embedding_list = result.embeddings[0].values
                
                if len(embedding_list) != self.dimension:
                    logger.error(
                        f"Embedding dimension mismatch: expected {self.dimension}, "
                        f"got {len(embedding_list)}"
                    )
                    return [0.0] * self.dimension
                
                return list(embedding_list)
            else:
                logger.error("No embeddings returned from Gemini API")
                return [0.0] * self.dimension
            
        except Exception as e:
            logger.error(f"Error generating embedding: {e}")
            # Return zero vector on error
            return [0.0] * self.dimension
    
    def generate_embeddings_batch(self, texts: List[str]) -> List[List[float]]:
        """
        Generate embeddings for multiple texts in batch using Gemini
        
        Args:
            texts: List of input texts
            
        Returns:
            List of embedding vectors
        """
        self._ensure_client()
        
        if not texts:
            return []
        
        try:
            # Gemini supports batch embedding
            result = self.client.models.embed_content(
                model=self.model_name,
                contents=texts,
                config=types.EmbedContentConfig(output_dimensionality=self.dimension)
            )
            
            # Extract embedding values for all texts
            embeddings = []
            for embedding_obj in result.embeddings:
                embedding_list = list(embedding_obj.values)
                if len(embedding_list) != self.dimension:
                    logger.warning(
                        f"Embedding dimension mismatch: expected {self.dimension}, "
                        f"got {len(embedding_list)}, using zero vector"
                    )
                    embeddings.append([0.0] * self.dimension)
                else:
                    embeddings.append(embedding_list)
            
            return embeddings
            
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


