"""
Service for storing and retrieving documents with chunked embeddings
"""
import logging
from typing import List, Dict, Any, Optional
from datetime import datetime
import json
import uuid
import asyncio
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
    """Service for storing and retrieving documents with chunked vector embeddings"""
    
    async def store_document(
        self, 
        request: DocumentSubmitRequest, 
        db_pool: AsyncConnectionPool
    ) -> Dict[str, Any]:
        """
        Store document with chunked embeddings in the database
        
        Args:
            request: Document submission request
            db_pool: Database connection pool
            
        Returns:
            Dictionary with document_id, chunks_stored, and success status
        """
        try:
            # Chunk the anonymized text using Docling's hybrid chunking
            chunks = chunking_service.chunk_text(
                text=request.anonymized_text,
                metadata={
                    "file_name": request.file_name,
                    "file_type": request.file_type
                }
            )
            
            if not chunks:
                chunks = [{
                    "chunk_index": 0,
                    "text": request.anonymized_text,
                    "enriched_text": request.anonymized_text,
                    "metadata": {}
                }]
            
            # Generate embeddings for all chunks in batch
            chunk_texts = [chunk["enriched_text"] for chunk in chunks]
            embeddings = embedding_service.generate_embeddings_batch(chunk_texts)
            
            # Convert embeddings to pgvector format
            embedding_strs = [
                "[" + ",".join(str(x) for x in emb) + "]" 
                for emb in embeddings
            ]
            
            # Convert jargons to JSONB format
            jargons_json = Jsonb([
                {"jargon": j.jargon, "replacement": j.replacement}
                for j in request.jargons
            ])
            
            # Generate UUID for document
            document_id = str(uuid.uuid4())
            
            # Step 3: Store document and chunks in database (transaction)
            # Retry logic for connection issues
            max_retries = 3
            retry_count = 0
            last_error = None
            
            while retry_count < max_retries:
                try:
                    async with db_pool.connection() as conn:
                        # Test connection before using it
                        async with conn.cursor() as test_cur:
                            await test_cur.execute("SELECT 1")
                        
                        async with conn.transaction():
                            # Insert parent document
                            doc_query = """
                                INSERT INTO documents (
                                    id, file_name, file_type, file_size, processing_method,
                                    anonymized_title, year_of_study, study_region,
                                    status, client_categories, study_types, research_methodologies,
                                    consumer_segments, miscellaneous_tags,
                                    anonymized_text, document_description, jargons, total_chunks
                                ) VALUES (
                                    %s, %s, %s, %s, %s,
                                    %s, %s, %s,
                                    %s, %s, %s, %s,
                                    %s, %s,
                                    %s, %s, %s, %s
                                )
                                RETURNING id, created_at
                            """
                            
                            async with conn.cursor() as cur:
                                await cur.execute(
                                    doc_query,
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
                                        len(chunks)
                                    )
                                )
                                
                                row = await cur.fetchone()
                                doc_id = str(row[0])
                                created_at = row[1].isoformat()
                            
                            # Insert chunks with embeddings (batch insert for better performance)
                            chunk_query = """
                                INSERT INTO document_chunks (
                                    id, document_id, chunk_index, chunk_text, enriched_text, embedding
                                ) VALUES (
                                    %s, %s, %s, %s, %s, %s::vector
                                )
                            """
                            
                            # Prepare batch data
                            chunk_data = [
                                (
                                    str(uuid.uuid4()),
                                    document_id,
                                    chunk["chunk_index"],
                                    chunk["text"],
                                    chunk["enriched_text"],
                                    emb_str
                                )
                                for chunk, emb_str in zip(chunks, embedding_strs)
                            ]
                            
                            async with conn.cursor() as cur:
                                await cur.executemany(chunk_query, chunk_data)
                            
                            return {
                                "success": True,
                                "document_id": doc_id,
                                "chunks_stored": len(chunks),
                                "created_at": created_at
                            }
                    
                except Exception as conn_error:
                    last_error = conn_error
                    retry_count += 1
                    if retry_count < max_retries:
                        logger.warning(f"Database connection error (attempt {retry_count}/{max_retries}): {conn_error}")
                        await asyncio.sleep(1)  # Wait before retrying
                    else:
                        logger.error(f"Failed after {max_retries} retries: {conn_error}")
                        raise
                    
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
        Search documents using chunk-based vector similarity
        
        Args:
            request: Search request with query and filters
            db_pool: Database connection pool
            
        Returns:
            List of matching documents with similarity scores and matching chunks
        """
        try:
            # Generate embedding for search query
            query_embedding = embedding_service.generate_embedding(request.query)
            embedding_str = "[" + ",".join(str(x) for x in query_embedding) + "]"
            
            # Build query with optional filters
            conditions = []
            filter_params = []
            
            # Clean up filters
            client_cats = [c.strip() for c in (request.client_categories or []) if c and c.strip()]
            study_types_list = [s.strip() for s in (request.study_types or []) if s and s.strip()]
            year_str = str(request.year_of_study).strip() if request.year_of_study else None
            
            if client_cats:
                conditions.append("d.client_categories && %s")
                filter_params.append(client_cats)
            
            if study_types_list:
                conditions.append("d.study_types && %s")
                filter_params.append(study_types_list)
            
            if year_str:
                conditions.append("d.year_of_study = %s")
                filter_params.append(year_str)
            
            where_clause = "WHERE " + " AND ".join(conditions) if conditions else ""
            
            # Search chunks and aggregate by document
            query = f"""
                WITH chunk_matches AS (
                    SELECT 
                        c.document_id,
                        c.id as chunk_id,
                        c.chunk_index,
                        c.chunk_text,
                        c.enriched_text,
                        1 - (c.embedding <=> '{embedding_str}'::vector) as similarity_score,
                        ROW_NUMBER() OVER (PARTITION BY c.document_id ORDER BY c.embedding <=> '{embedding_str}'::vector) as rank
                    FROM document_chunks c
                    JOIN documents d ON c.document_id = d.id
                    {where_clause}
                    ORDER BY c.embedding <=> '{embedding_str}'::vector
                )
                SELECT 
                    d.id,
                    d.file_name,
                    d.anonymized_title,
                    d.client_categories,
                    d.study_types,
                    d.year_of_study,
                    d.study_region,
                    d.total_chunks,
                    d.created_at,
                    cm.chunk_id,
                    cm.chunk_index,
                    cm.chunk_text,
                    cm.enriched_text,
                    cm.similarity_score,
                    cm.rank
                FROM documents d
                JOIN chunk_matches cm ON d.id = cm.document_id
                WHERE cm.rank <= 3
                ORDER BY cm.similarity_score DESC
                LIMIT %s
            """
            
            params = filter_params + [request.limit]
            
            async with db_pool.connection() as conn:
                async with conn.cursor() as cur:
                    await cur.execute(query, params)
                    rows = await cur.fetchall()
                
                # Group results by document
                docs_dict: Dict[str, Dict] = {}
                for row in rows:
                    doc_id = str(row[0])
                    
                    if doc_id not in docs_dict:
                        enriched_text = row[12]
                        docs_dict[doc_id] = {
                            "id": doc_id,
                            "file_name": row[1],
                            "anonymized_title": row[2],
                            "client_categories": row[3],
                            "study_types": row[4],
                            "year_of_study": row[5],
                            "study_region": row[6],
                            "total_chunks": row[7],
                            "created_at": row[8].isoformat(),
                            "similarity_score": row[13],
                            "snippet": enriched_text[:200] + "..." if len(enriched_text) > 200 else enriched_text,
                            "matching_chunks": []
                        }
                    
                    docs_dict[doc_id]["matching_chunks"].append(
                        DocumentChunk(
                            id=str(row[9]),
                            document_id=doc_id,
                            chunk_index=row[10],
                            chunk_text=row[11],
                            enriched_text=row[12],
                            similarity_score=float(row[13])
                        )
                    )
                
                return [DocumentSearchResult(**doc_data) for doc_data in docs_dict.values()]
                
        except Exception as e:
            logger.error(f"Error searching documents: {e}", exc_info=True)
            return []
    
    async def get_document(
        self, 
        document_id: str, 
        db_pool: AsyncConnectionPool
    ) -> Optional[Dict[str, Any]]:
        """
        Retrieve a document by ID with all its chunks
        
        Args:
            document_id: UUID of the document
            db_pool: Database connection pool
            
        Returns:
            Document data with chunks or None if not found
        """
        try:
            async with db_pool.connection() as conn:
                # Get document
                doc_query = """
                    SELECT 
                        id, file_name, file_type, file_size, processing_method,
                        anonymized_title, year_of_study, study_region,
                        status, client_categories, study_types, research_methodologies,
                        consumer_segments, miscellaneous_tags,
                        anonymized_text, document_description, jargons, total_chunks,
                        created_at, updated_at
                    FROM documents
                    WHERE id = %s
                """
                
                async with conn.cursor() as cur:
                    await cur.execute(doc_query, (document_id,))
                    doc_row = await cur.fetchone()
                
                if not doc_row:
                    return None
                
                # Get chunks
                chunks_query = """
                    SELECT 
                        id, chunk_index, chunk_text, enriched_text
                    FROM document_chunks
                    WHERE document_id = %s
                    ORDER BY chunk_index
                """
                
                async with conn.cursor() as cur:
                    await cur.execute(chunks_query, (document_id,))
                    chunk_rows = await cur.fetchall()
                
                # Convert to dictionary
                doc_columns = [
                    "id", "file_name", "file_type", "file_size", "processing_method",
                    "anonymized_title", "year_of_study", "study_region",
                    "status", "client_categories", "study_types", "research_methodologies",
                    "consumer_segments", "miscellaneous_tags",
                    "anonymized_text", "document_description", "jargons", "total_chunks",
                    "created_at", "updated_at"
                ]
                doc_data = dict(zip(doc_columns, doc_row))
                
                # Add chunks
                doc_data["chunks"] = [
                    {
                        "id": str(row[0]),
                        "chunk_index": row[1],
                        "chunk_text": row[2],
                        "enriched_text": row[3]
                    }
                    for row in chunk_rows
                ]
                
                return doc_data
                
        except Exception as e:
            logger.error(f"Error retrieving document: {e}", exc_info=True)
            return None


# Global instance
document_store_service = DocumentStoreService()

