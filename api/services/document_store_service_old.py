"""
Service for storing and retrieving documents with embeddings
"""
import logging
from typing import List, Dict, Any, Optional
from datetime import datetime
import json
import uuid
from psycopg_pool import AsyncConnectionPool
from psycopg.types.json import Jsonb

from api.models import (
    DocumentSubmitRequest, 
    DocumentSearchRequest, 
    DocumentSearchResult,
    DocumentChunk
)
from api.services.embedding_service import embedding_service
from api.services.chunking_service import chunking_service

logger = logging.getLogger(__name__)


class DocumentStoreService:
    """Service for managing document storage with vector embeddings"""
    
    async def store_document(
        self, 
        request: DocumentSubmitRequest, 
        db_pool: AsyncConnectionPool
    ) -> Dict[str, Any]:
        """
        Store document with metadata and embedding in the database
        
        Args:
            request: Document submission request
            db_pool: Database connection pool
            
        Returns:
            Dictionary with document_id and success status
        """
        try:
            # Generate embedding from anonymized text
            logger.info("Generating embedding for document")
            embedding = embedding_service.generate_embedding(request.anonymized_text)
            
            # Convert embedding list to pgvector format string: "[1.0, 2.0, 3.0]"
            embedding_str = "[" + ",".join(str(x) for x in embedding) + "]"
            
            # Convert jargons to JSONB format
            jargons_json = Jsonb([
                {"jargon": j.jargon, "replacement": j.replacement}
                for j in request.jargons
            ])
            
            # Generate UUID for document
            document_id = str(uuid.uuid4())
            
            # Insert document into database
            async with db_pool.connection() as conn:
                query = """
                    INSERT INTO documents (
                        id, file_name, file_type, file_size, processing_method,
                        anonymized_title, year_of_study, study_region,
                        status, client_categories, study_types, research_methodologies,
                        consumer_segments, miscellaneous_tags,
                        anonymized_text, document_description, jargons, embedding
                    ) VALUES (
                        %s, %s, %s, %s, %s,
                        %s, %s, %s,
                        %s, %s, %s, %s,
                        %s, %s,
                        %s, %s, %s, %s::vector
                    )
                    RETURNING id, created_at
                """
                
                # Use cursor for INSERT ... RETURNING
                async with conn.cursor() as cur:
                    await cur.execute(
                        query,
                        (
                            document_id,
                            request.file_name,
                            request.file_type,
                            request.file_size,
                            request.processing_method,
                            request.anonymized_title,
                            request.year_of_study,
                            request.study_region,
                            request.status,
                            request.client_categories,
                            request.study_types,
                            request.research_methodologies,
                            request.consumer_segments,
                            request.miscellaneous_tags,
                            request.anonymized_text,
                            request.document_description,
                            jargons_json,
                            embedding_str
                        )
                    )
                    
                    row = await cur.fetchone()
                
                logger.info(f"Document stored successfully with ID: {row[0]}")
                
                return {
                    "success": True,
                    "document_id": str(row[0]),
                    "created_at": row[1].isoformat()
                }
                
        except Exception as e:
            logger.error(f"Error storing document: {e}", exc_info=True)
            return {
                "success": False,
                "error": str(e)
            }
    
    async def search_documents(
        self, 
        request: DocumentSearchRequest, 
        db_pool: AsyncConnectionPool
    ) -> List[DocumentSearchResult]:
        """
        Search documents using vector similarity
        
        Args:
            request: Search request with query and filters
            db_pool: Database connection pool
            
        Returns:
            List of matching documents with similarity scores
        """
        try:
            # Generate embedding for search query
            logger.info(f"Searching documents with query: {request.query}")
            query_embedding = embedding_service.generate_embedding(request.query)
            
            # Convert embedding to pgvector format
            embedding_str = "[" + ",".join(str(x) for x in query_embedding) + "]"
            
            # Build query with optional filters
            conditions = []
            params = [embedding_str, embedding_str, request.limit]
            
            if request.client_categories:
                conditions.append("client_categories && %s")  # Overlap operator for arrays
                params.insert(-1, request.client_categories)
            
            if request.study_types:
                conditions.append("study_types && %s")  # Overlap operator for arrays
                params.insert(-1, request.study_types)
            
            if request.year_of_study:
                conditions.append("year_of_study = %s")
                params.insert(-1, request.year_of_study)
            
            where_clause = ""
            if conditions:
                where_clause = "WHERE " + " AND ".join(conditions)
            
            query = f"""
                SELECT 
                    id,
                    file_name,
                    anonymized_title,
                    client_categories,
                    study_types,
                    year_of_study,
                    study_region,
                    anonymized_text,
                    created_at,
                    1 - (embedding <=> %s::vector) as similarity_score
                FROM documents
                {where_clause}
                ORDER BY embedding <=> %s::vector
                LIMIT %s
            """
            
            async with db_pool.connection() as conn:
                async with conn.cursor() as cur:
                    await cur.execute(query, params)
                    rows = await cur.fetchall()
                
                results = []
                for row in rows:
                    # Create snippet from anonymized text
                    snippet = row[7][:200] + "..." if len(row[7]) > 200 else row[7]
                    
                    results.append(DocumentSearchResult(
                        id=str(row[0]),
                        file_name=row[1],
                        anonymized_title=row[2],
                        client_categories=row[3],
                        study_types=row[4],
                        year_of_study=row[5],
                        study_region=row[6],
                        similarity_score=float(row[9]),
                        snippet=snippet,
                        created_at=row[8].isoformat()
                    ))
                
                logger.info(f"Found {len(results)} documents")
                return results
                
        except Exception as e:
            logger.error(f"Error searching documents: {e}", exc_info=True)
            return []
    
    async def get_document_by_id(
        self, 
        document_id: str, 
        db_pool: AsyncConnectionPool
    ) -> Optional[Dict[str, Any]]:
        """
        Retrieve a document by ID
        
        Args:
            document_id: UUID of the document
            db_pool: Database connection pool
            
        Returns:
            Document data or None if not found
        """
        try:
            async with db_pool.connection() as conn:
                query = """
                    SELECT 
                        id, file_name, file_type, file_size, processing_method,
                        anonymized_title, year_of_study, study_region,
                        status, client_categories, study_types, research_methodologies,
                        consumer_segments, miscellaneous_tags,
                        anonymized_text, document_description, jargons,
                        created_at, updated_at
                    FROM documents
                    WHERE id = %s
                """
                
                async with conn.cursor() as cur:
                    await cur.execute(query, (document_id,))
                    row = await cur.fetchone()
                
                if not row:
                    return None
                
                # Convert row tuple to dictionary
                columns = [
                    "id", "file_name", "file_type", "file_size", "processing_method",
                    "anonymized_title", "year_of_study", "study_region",
                    "status", "client_categories", "study_types", "research_methodologies",
                    "consumer_segments", "miscellaneous_tags",
                    "anonymized_text", "document_description", "jargons",
                    "created_at", "updated_at"
                ]
                return dict(zip(columns, row))
                
        except Exception as e:
            logger.error(f"Error retrieving document: {e}", exc_info=True)
            return None


# Global instance
document_store_service = DocumentStoreService()


