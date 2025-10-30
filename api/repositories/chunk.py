"""
Chunk Repository

Handles all database operations for document chunks including vector search.
"""
from typing import List, Optional, Tuple
from uuid import UUID

from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from api.db.models import DocumentChunk
from api.schemas.chunk import ChunkCreate, ChunkSearchResult


class ChunkRepository:
    """Repository for document chunk database operations"""
    
    def __init__(self, session: AsyncSession):
        self.session = session
    
    async def create(self, chunk_data: ChunkCreate) -> DocumentChunk:
        """
        Create a new document chunk.
        
        Args:
            chunk_data: Chunk creation data
            
        Returns:
            Created chunk instance
        """
        chunk = DocumentChunk(
            document_id=chunk_data.document_id,
            chunk_index=chunk_data.chunk_index,
            chunk_text=chunk_data.chunk_text,
            enriched_text=chunk_data.enriched_text,
            embedding=chunk_data.embedding,
        )
        
        self.session.add(chunk)
        await self.session.commit()
        await self.session.refresh(chunk)
        
        return chunk
    
    async def create_many(self, chunks_data: List[ChunkCreate]) -> List[DocumentChunk]:
        """
        Create multiple chunks in a single transaction.
        
        Args:
            chunks_data: List of chunk creation data
            
        Returns:
            List of created chunk instances
        """
        chunks = [
            DocumentChunk(
                document_id=chunk.document_id,
                chunk_index=chunk.chunk_index,
                chunk_text=chunk.chunk_text,
                enriched_text=chunk.chunk_text,
                embedding=chunk.embedding,
            )
            for chunk in chunks_data
        ]
        
        self.session.add_all(chunks)
        await self.session.commit()
        
        # Refresh all chunks to get IDs
        for chunk in chunks:
            await self.session.refresh(chunk)
        
        return chunks
    
    async def get_by_id(self, chunk_id: UUID) -> Optional[DocumentChunk]:
        """
        Get chunk by ID.
        
        Args:
            chunk_id: Chunk UUID
            
        Returns:
            Chunk if found, None otherwise
        """
        stmt = select(DocumentChunk).where(DocumentChunk.id == chunk_id)
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()
    
    async def get_by_document(
        self, 
        document_id: UUID,
        
        
        include_embeddings: bool = False
    ) -> List[DocumentChunk]:
        """
        Get all chunks for a document.
        
        Args:
            document_id: Document UUID
            include_embeddings: Whether to include embedding data
            
        Returns:
            List of chunks ordered by chunk_index
        """
        stmt = select(DocumentChunk).where(
            DocumentChunk.document_id == document_id
        ).order_by(DocumentChunk.chunk_index)
        
        result = await self.session.execute(stmt)
        return list(result.scalars().all())
    
    async def search_similar(
        self,
        query_embedding: List[float],
        limit: int = 10,
        threshold: float = 0.5,
        filters: Optional[dict] = None,
    ) -> List[Tuple[DocumentChunk, float]]:
        """
        Search for similar chunks using vector similarity (cosine distance).
        
        Args:
            query_embedding: Query embedding vector
            limit: Maximum number of results
            threshold: Minimum similarity threshold (0-1)
            filters: Optional filters (e.g., document_id, categories)
            
        Returns:
            List of (chunk, similarity_score) tuples
        """
        # Convert embedding to pgvector format
        embedding_str = "[" + ",".join(str(x) for x in query_embedding) + "]"
        
        # Build base query with cosine similarity
        # Note: <=> is cosine distance (0 = identical, 2 = opposite)
        # We convert to similarity score (1 - distance/2)
        query = """
            SELECT 
                dc.id,
                dc.document_id,
                dc.chunk_index,
                dc.chunk_text,
                dc.enriched_text,
                dc.created_at,
                1 - (dc.embedding <=> :embedding::vector) / 2 AS similarity
            FROM document_chunks dc
            WHERE dc.embedding IS NOT NULL
        """
        
        # Add filters if provided
        if filters and "document_id" in filters:
            query += " AND dc.document_id = :document_id"
        
        # Filter by similarity threshold
        query += " AND (1 - (dc.embedding <=> :embedding::vector) / 2) >= :threshold"
        
        # Order by similarity and limit
        query += " ORDER BY dc.embedding <=> :embedding::vector LIMIT :limit"
        
        # Prepare parameters
        params = {
            "embedding": embedding_str,
            "threshold": threshold,
            "limit": limit,
        }
        
        if filters and "document_id" in filters:
            params["document_id"] = filters["document_id"]
        
        # Execute query
        result = await self.session.execute(text(query), params)
        rows = result.fetchall()
        
        # Convert to (DocumentChunk, similarity) tuples
        chunks_with_scores = []
        for row in rows:
            # Create chunk object from row data
            chunk = DocumentChunk(
                id=row.id,
                document_id=row.document_id,
                chunk_index=row.chunk_index,
                chunk_text=row.chunk_text,
                enriched_text=row.enriched_text,
                created_at=row.created_at,
            )
            similarity = float(row.similarity)
            chunks_with_scores.append((chunk, similarity))
        
        return chunks_with_scores
    
    async def delete_by_document(self, document_id: UUID) -> int:
        """
        Delete all chunks for a document.
        
        Args:
            document_id: Document UUID
            
        Returns:
            Number of chunks deleted
        """
        stmt = select(DocumentChunk).where(
            DocumentChunk.document_id == document_id
        )
        result = await self.session.execute(stmt)
        chunks = result.scalars().all()
        
        count = len(chunks)
        for chunk in chunks:
            await self.session.delete(chunk)
        
        await self.session.commit()
        return count
    
    async def count_by_document(self, document_id: UUID) -> int:
        """
        Count chunks for a document.
        
        Args:
            document_id: Document UUID
            
        Returns:
            Number of chunks
        """
        stmt = select(func.count(DocumentChunk.id)).where(
            DocumentChunk.document_id == document_id
        )
        result = await self.session.execute(stmt)
        return result.scalar() or 0



