"""
Document Repository

Handles all database operations for documents using SQLAlchemy ORM.
"""
from typing import List, Optional
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from api.db.models import Document, DocumentChunk
from api.schemas.document import DocumentCreate, DocumentUpdate
from api.enums import DocumentStatus


class DocumentRepository:
    """Repository for document database operations"""
    
    def __init__(self, session: AsyncSession):
        self.session = session
    
    async def create(self, document_data: DocumentCreate) -> Document:
        """
        Create a new document.
        
        Args:
            document_data: Document creation data
            
        Returns:
            Created document instance
        """
        # Convert jargons list to dict format
        jargons_dict = {j.jargon: j.replacement for j in document_data.jargons}
        
        document = Document(
            file_name=document_data.file_name,
            file_type=document_data.file_type,
            file_size=document_data.file_size,
            processing_method=document_data.processing_method,
            anonymized_title=document_data.anonymized_title,
            year_of_study=document_data.year_of_study,
            study_region=document_data.study_region,
            company_name=document_data.company_name,
            status=document_data.status,
            client_categories=document_data.client_categories,
            study_types=document_data.study_types,
            research_methodologies=document_data.research_methodologies,
            consumer_segments=document_data.consumer_segments,
            miscellaneous_tags=document_data.miscellaneous_tags,
            anonymized_text=document_data.anonymized_text,
            document_description=document_data.document_description,
            jargons=jargons_dict,
            token_count=document_data.token_count,
            created_by=document_data.created_by,
        )
        
        self.session.add(document)
        await self.session.commit()
        await self.session.refresh(document)
        
        return document
    
    async def get_by_id(
        self, 
        document_id: UUID,
        include_chunks: bool = False
    ) -> Optional[Document]:
        """
        Get document by ID.
        
        Args:
            document_id: Document UUID
            include_chunks: Whether to load chunks relationship
            
        Returns:
            Document if found, None otherwise
        """
        stmt = select(Document).where(Document.id == document_id)
        
        if include_chunks:
            stmt = stmt.options(selectinload(Document.chunks))
        
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()
    
    async def get_all(
        self,
        skip: int = 0,
        limit: int = 100,
        status: Optional[str] = None,
    ) -> List[Document]:
        """
        Get all documents with pagination and optional filtering.
        
        Args:
            skip: Number of records to skip
            limit: Maximum number of records to return
            status: Filter by status (optional)
            
        Returns:
            List of documents
        """
        stmt = select(Document).order_by(Document.created_at.desc())
        
        if status:
            stmt = stmt.where(Document.status == status)
        
        stmt = stmt.offset(skip).limit(limit)
        
        result = await self.session.execute(stmt)
        return list(result.scalars().all())
    
    async def get_summaries(
        self,
        skip: int = 0,
        limit: int = 100,
        filters: Optional[dict] = None,
    ) -> List[Document]:
        """
        Get document summaries (without heavy fields like anonymized_text).
        
        Args:
            skip: Number of records to skip
            limit: Maximum number of records to return
            filters: Dictionary of filters to apply
            
        Returns:
            List of documents with summary fields only
        """
        stmt = select(Document).order_by(Document.created_at.desc())
        
        # Apply filters
        if filters:
            if "status" in filters:
                stmt = stmt.where(Document.status == filters["status"])
            
            if "year_of_study" in filters:
                stmt = stmt.where(Document.year_of_study == filters["year_of_study"])
            
            if "study_region" in filters:
                stmt = stmt.where(Document.study_region == filters["study_region"])
            
            # Array field filters
            if "client_categories" in filters and filters["client_categories"]:
                stmt = stmt.where(
                    Document.client_categories.overlap(filters["client_categories"])
                )
            
            if "study_types" in filters and filters["study_types"]:
                stmt = stmt.where(
                    Document.study_types.overlap(filters["study_types"])
                )
            
            if "research_methodologies" in filters and filters["research_methodologies"]:
                stmt = stmt.where(
                    Document.research_methodologies.overlap(filters["research_methodologies"])
                )
            
            if "consumer_segments" in filters and filters["consumer_segments"]:
                stmt = stmt.where(
                    Document.consumer_segments.overlap(filters["consumer_segments"])
                )
        
        stmt = stmt.offset(skip).limit(limit)
        
        result = await self.session.execute(stmt)
        return list(result.scalars().all())
    
    async def update(
        self, 
        document_id: UUID, 
        document_data: DocumentUpdate
    ) -> Optional[Document]:
        """
        Update a document.
        
        Args:
            document_id: Document UUID
            document_data: Update data
            
        Returns:
            Updated document if found, None otherwise
        """
        document = await self.get_by_id(document_id)
        
        if not document:
            return None
        
        # Update only provided fields
        update_data = document_data.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(document, field, value)
        
        await self.session.commit()
        await self.session.refresh(document)
        
        return document
    
    async def delete(self, document_id: UUID) -> bool:
        """
        Delete a document.
        
        Args:
            document_id: Document UUID
            
        Returns:
            True if deleted, False if not found
        """
        document = await self.get_by_id(document_id)
        
        if not document:
            return False
        
        await self.session.delete(document)
        await self.session.commit()
        
        return True
    
    async def update_chunk_count(self, document_id: UUID, count: int) -> None:
        """
        Update the total chunk count for a document.
        
        Args:
            document_id: Document UUID
            count: New chunk count
        """
        document = await self.get_by_id(document_id)
        if document:
            document.total_chunks = count
            await self.session.commit()
    
    async def search_by_text(
        self,
        query: str,
        filters: Optional[dict] = None,
        limit: int = 10,
    ) -> List[Document]:
        """
        Search documents by text (file_name, anonymized_title, description).
        
        Args:
            query: Search query
            filters: Optional filters
            limit: Maximum results
            
        Returns:
            List of matching documents
        """
        stmt = select(Document).where(
            or_(
                Document.file_name.ilike(f"%{query}%"),
                Document.anonymized_title.ilike(f"%{query}%"),
                Document.document_description.ilike(f"%{query}%"),
            )
        )
        
        # Apply filters if provided
        if filters:
            if "status" in filters:
                stmt = stmt.where(Document.status == filters["status"])
            # Add more filters as needed
        
        stmt = stmt.order_by(Document.created_at.desc()).limit(limit)
        
        result = await self.session.execute(stmt)
        return list(result.scalars().all())
    
    async def count(self, filters: Optional[dict] = None) -> int:
        """
        Count documents with optional filters.
        
        Args:
            filters: Optional filters
            
        Returns:
            Count of documents
        """
        stmt = select(func.count(Document.id))
        
        if filters:
            if "status" in filters:
                stmt = stmt.where(Document.status == filters["status"])
            # Add more filters as needed
        
        result = await self.session.execute(stmt)
        return result.scalar() or 0

