"""
Custom Query Engine with Routing and Metadata Filtering

Intelligent query engine that routes between vector search and SQL queries.
Uses Gemini for LLM operations and SQLAlchemy for database access.
"""

import re
import logging
from typing import List, Dict, Any, Optional

from api.services.gemini_service import get_gemini_response
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

logger = logging.getLogger(__name__)


class QueryClassifier:
    """Classifies queries into SQL or Vector search types"""
    
    @classmethod
    def classify_query(cls, query: str, force_sql: bool = False) -> str:
        """
        Classify query as 'sql' or 'vector'
        
        Args:
            query: The user query string
            force_sql: Force SQL mode regardless of query content
            
        Returns:
            'sql' or 'vector'
        """
        if force_sql:
            logger.info("Query forced to SQL mode")
            return 'sql'
        
        logger.info("Query classified as vector search")
        return 'vector'


class MetadataFilterBuilder:
    """Builds SQL WHERE clauses from metadata filters"""
    
    @staticmethod
    def build_filter_sql(filters: Dict[str, Any]) -> tuple[str, Dict[str, Any]]:
        """
        Build SQL WHERE clause from filters using SQLAlchemy bind parameter names
        
        Args:
            filters: Dictionary of filter key-value pairs
            
        Returns:
            Tuple of (where_clause, parameter_dict)
            where_clause uses :param_name format for SQLAlchemy bind parameters
        """
        conditions = []
        param_dict = {}
        
        # Handle None or empty filters
        if not filters:
            return "1=1", {}
        
        # Validate filters dictionary
        if not isinstance(filters, dict):
            logger.warning(f"Invalid filters type: {type(filters)}, expected dict")
            return "1=1", {}
        
        param_counter = 0
        
        # Year range filters
        if 'year_from' in filters and filters['year_from'] and str(filters['year_from']).strip():
            try:
                year_from = int(str(filters['year_from']).strip())
                param_name = f"year_from_{param_counter}"
                conditions.append(f"CAST(year_of_study AS INTEGER) >= :{param_name}")
                param_dict[param_name] = year_from
                param_counter += 1
            except (ValueError, TypeError) as e:
                logger.warning(f"Invalid year_from value: {filters['year_from']}, error: {e}")
            
        if 'year_to' in filters and filters['year_to'] and str(filters['year_to']).strip():
            try:
                year_to = int(str(filters['year_to']).strip())
                param_name = f"year_to_{param_counter}"
                conditions.append(f"CAST(year_of_study AS INTEGER) <= :{param_name}")
                param_dict[param_name] = year_to
                param_counter += 1
            except (ValueError, TypeError) as e:
                logger.warning(f"Invalid year_to value: {filters['year_to']}, error: {e}")
        
        # Study region filter (case-insensitive partial match)
        if 'study_region' in filters and filters['study_region'] and str(filters['study_region']).strip():
            try:
                param_name = f"study_region_{param_counter}"
                conditions.append(f"LOWER(study_region) LIKE LOWER(:{param_name})")
                param_dict[param_name] = f"%{filters['study_region']}%"
                param_counter += 1
            except Exception as e:
                logger.warning(f"Error processing study_region filter: {e}")
        
        # Document IDs filter (for filtering by specific documents)
        if 'document_ids' in filters and filters['document_ids']:
            try:
                doc_ids = filters['document_ids']
                if isinstance(doc_ids, list) and len(doc_ids) > 0:
                    # Convert UUIDs to strings if necessary
                    doc_id_strs = [str(doc_id) for doc_id in doc_ids]
                    param_name = f"document_ids_{param_counter}"
                    # Use ANY for IN-like behavior with array parameter
                    conditions.append(f"d.id::text = ANY(:{param_name})")
                    param_dict[param_name] = doc_id_strs
                    param_counter += 1
                    logger.info(f"Added document_ids filter: {len(doc_id_strs)} documents")
            except Exception as e:
                logger.warning(f"Error processing document_ids filter: {e}")
        
        # Array filters (uses && operator for array overlap)
        array_fields = {
            'client_categories': 'client_categories',
            'study_types': 'study_types',
            'research_methodologies': 'research_methodologies',
            'consumer_segments': 'consumer_segments',
            'miscellaneous_tags': 'miscellaneous_tags',
        }
        
        # Additional text filters
        text_fields = {
            'anonymized_title': 'anonymized_title',
            'status': 'status',
        }
        
        for filter_key, db_field in array_fields.items():
            if filter_key in filters and filters[filter_key]:
                values = filters[filter_key] if isinstance(filters[filter_key], list) else [filters[filter_key]]
                # Filter out empty strings and ensure we have valid values
                valid_values = [v for v in values if v and str(v).strip()]
                if valid_values:
                    try:
                        param_name = f"{filter_key}_{param_counter}"
                        conditions.append(f"{db_field} && :{param_name}")
                        param_dict[param_name] = valid_values
                        param_counter += 1
                    except Exception as e:
                        logger.warning(f"Error processing array filter {filter_key}: {e}")
                        continue
        
        # Handle additional text filters
        for filter_key, db_field in text_fields.items():
            if filter_key in filters and filters[filter_key] and str(filters[filter_key]).strip():
                try:
                    param_name = f"{filter_key}_{param_counter}"
                    conditions.append(f"LOWER({db_field}) LIKE LOWER(:{param_name})")
                    param_dict[param_name] = f"%{filters[filter_key]}%"
                    param_counter += 1
                except Exception as e:
                    logger.warning(f"Error processing text filter {filter_key}: {e}")
                    continue
        
        where_clause = " AND ".join(conditions) if conditions else "1=1"
        return where_clause, param_dict


class SQLQueryEngine:
    """Executes SQL queries for statistics and counts"""
    
    def __init__(self, session: AsyncSession):
        self.session = session
    
    async def execute_query(self, query: str, filters: Dict[str, Any]) -> Dict[str, Any]:
        """
        Execute a statistical SQL query with filters
        
        Args:
            query: The user query
            filters: Metadata filters
            
        Returns:
            Dictionary with query results
        """
        query_lower = query.lower()
        
        # Build filter clause - returns (where_clause, param_dict) with :name format
        where_clause, param_dict = MetadataFilterBuilder.build_filter_sql(filters)
        
        result = {
            'query_type': 'sql',
            'filters_applied': filters,
        }
        
        try:
            # Count total documents matching filters
            if any(keyword in query_lower for keyword in ['how many', 'count', 'number of', 'total']):
                sql = text("SELECT COUNT(*) as total_count FROM documents WHERE " + where_clause)
                result_obj = await self.session.execute(sql, param_dict)
                row = result_obj.fetchone()
                result['total_count'] = row[0] if row else 0
                
                # Get breakdown by year if requested
                if 'year' in query_lower or 'timeline' in query_lower:
                    sql = text("SELECT year_of_study, COUNT(*) as count FROM documents WHERE " + where_clause + " GROUP BY year_of_study ORDER BY CAST(year_of_study AS INTEGER)")
                    result_obj = await self.session.execute(sql, param_dict)
                    result['by_year'] = [
                        {'year': row[0], 'count': row[1]} 
                        for row in result_obj.fetchall()
                    ]
                
                # Get breakdown by client category if requested
                if 'client' in query_lower or 'category' in query_lower:
                    sql = text("SELECT UNNEST(client_categories) as category, COUNT(*) as count FROM documents WHERE " + where_clause + " AND client_categories IS NOT NULL AND array_length(client_categories, 1) > 0 GROUP BY category ORDER BY count DESC")
                    result_obj = await self.session.execute(sql, param_dict)
                    result['by_client_category'] = [
                        {'category': row[0], 'count': row[1]} 
                        for row in result_obj.fetchall()
                    ]
                
                # Get breakdown by study type
                if 'study type' in query_lower or 'research type' in query_lower:
                    sql = text("SELECT UNNEST(study_types) as study_type, COUNT(*) as count FROM documents WHERE " + where_clause + " AND study_types IS NOT NULL AND array_length(study_types, 1) > 0 GROUP BY study_type ORDER BY count DESC")
                    result_obj = await self.session.execute(sql, param_dict)
                    result['by_study_type'] = [
                        {'study_type': row[0], 'count': row[1]} 
                        for row in result_obj.fetchall()
                    ]
            
            # List documents matching filters
            elif 'list' in query_lower or 'show' in query_lower:
                sql = text("SELECT id, file_name, anonymized_title, year_of_study, study_region, client_categories, study_types, research_methodologies, consumer_segments, miscellaneous_tags, status, created_at FROM documents WHERE " + where_clause + " ORDER BY created_at DESC LIMIT 50")
                result_obj = await self.session.execute(sql, param_dict)
                result['documents'] = [
                    {
                        'id': str(row[0]),
                        'file_name': row[1],
                        'anonymized_title': row[2],
                        'year_of_study': row[3],
                        'study_region': row[4],
                        'client_categories': row[5],
                        'study_types': row[6],
                        'research_methodologies': row[7],
                        'consumer_segments': row[8],
                        'miscellaneous_tags': row[9],
                        'status': row[10],
                        'created_at': row[11].isoformat() if row[11] else None,
                    }
                    for row in result_obj.fetchall()
                ]
            
        except Exception as e:
            logger.error(f"SQL query execution error: {e}")
            result['error'] = str(e)
        
        return result


class VectorQueryEngine:
    """Custom vector query engine with metadata filtering"""
    
    def __init__(self, embedding_service, session: AsyncSession):
        self.embedding_service = embedding_service
        self.session = session
    
    async def execute_query(self, query_str: str, filters: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """
        Execute vector search with metadata filtering
        
        Args:
            query_str: The search query
            filters: Metadata filters to apply
            
        Returns:
            Dictionary with search results and AI response
        """
        logger.info(f"Vector search query: {query_str}")
        logger.info(f"Filters: {filters}")
        
        # Ensure filters is not None and handle empty filters
        if filters is None:
            filters = {}
        
        try:
            # Generate embedding for query
            logger.info(f"Generating embedding for query: '{query_str[:100]}...'")
            query_embedding = self.embedding_service.generate_embedding(query_str)
            
            if not query_embedding or len(query_embedding) == 0:
                logger.error("Failed to generate embedding for query")
                return {
                    'query_type': 'vector',
                    'results': [],
                    'ai_response': "Failed to generate embedding for the query. Please try again.",
                    'filters_applied': filters,
                }
            
            logger.info(f"Generated embedding with {len(query_embedding)} dimensions")
            
            non_zero_count = sum(1 for v in query_embedding if v != 0.0)
            if non_zero_count == 0:
                logger.error("Query embedding is all zeros - embedding generation failed")
                return {
                    'query_type': 'vector',
                    'results': [],
                    'ai_response': "Failed to generate embedding for the query. Please try again.",
                    'filters_applied': filters,
                }
            
            filter_clause, filter_param_dict = MetadataFilterBuilder.build_filter_sql(filters or {})
            
            embedding_str = "[" + ",".join(str(x) for x in query_embedding) + "]"
            param_dict = {**filter_param_dict, 'embedding': embedding_str}
            
            where_clause = "WHERE dc.embedding IS NOT NULL"
            if filter_clause and filter_clause != "1=1":
                where_clause += " AND " + filter_clause
            
            base_sql = """
                WITH ranked_chunks AS (
                    SELECT 
                        dc.id,
                        dc.chunk_text,
                        dc.enriched_text,
                        d.file_name,
                        d.anonymized_title,
                        d.year_of_study,
                        d.study_region,
                        d.client_categories,
                        d.study_types,
                        d.research_methodologies,
                        d.consumer_segments,
                        d.miscellaneous_tags,
                        d.document_description,
                        d.status,
                        dc.embedding <=> CAST(:embedding AS vector) as distance
                    FROM document_chunks dc
                    JOIN documents d ON dc.document_id = d.id
                    """ + where_clause + """
                )
                SELECT 
                    id,
                    chunk_text,
                    enriched_text,
                    file_name,
                    anonymized_title,
                    year_of_study,
                    study_region,
                    client_categories,
                    study_types,
                    research_methodologies,
                    consumer_segments,
                    miscellaneous_tags,
                    document_description,
                    status,
                    1 - (distance / 2.0) as similarity,
                    distance
                FROM ranked_chunks
                LIMIT 100
            """
            
            sql = text(base_sql)
            
            try:
                result_obj = await self.session.execute(sql, param_dict)
                rows = result_obj.fetchall()
            except Exception as query_error:
                logger.error(f"Vector search query execution failed: {query_error}")
                logger.exception("Vector search error")
                raise
            
            limit = filters.get('limit', 10) if filters else 10
            if rows:
                rows = sorted(rows, key=lambda r: float(r[15]))
                rows = rows[:limit]
                logger.info(f"Vector search returned {len(rows)} results")
            else:
                logger.warning("No results returned from vector search")
            
            if not rows:
                return {
                    'query_type': 'vector',
                    'results': [],
                    'ai_response': "I couldn't find any documents matching your query with the current filters. Try adjusting your filters or rephrasing your question.",
                    'filters_applied': filters,
                }
            
            # Build context from chunks
            contexts = []
            results = []
            
            for row in rows:
                chunk_info = {
                    'chunk_id': str(row[0]),
                    'chunk_text': row[1],
                    'enriched_text': row[2],
                    'file_name': row[3],
                    'anonymized_title': row[4],
                    'year_of_study': row[5],
                    'study_region': row[6],
                    'client_categories': row[7],
                    'study_types': row[8],
                    'research_methodologies': row[9],
                    'consumer_segments': row[10],
                    'miscellaneous_tags': row[11],
                    'document_description': row[12],
                    'status': row[13],
                    'similarity': float(row[14]),
                }
                results.append(chunk_info)
                
                # Build context string
                context_parts = [
                    f"Document: {row[4] or row[3]}",
                ]
                if row[5]:
                    context_parts.append(f"Year: {row[5]}")
                if row[6]:
                    context_parts.append(f"Region: {row[6]}")
                if row[12]:
                    context_parts.append(f"Description: {row[12]}")
                
                context_parts.append(f"\nContent: {row[2]}")
                contexts.append("\n".join(context_parts))
            
            # Generate AI response using Gemini
            context_str = "\n\n---\n\n".join(contexts)  # Use all contexts
            
            prompt = (
                "Context information from research documents is below.\n"
                "---------------------\n"
                f"{context_str}\n"
                "---------------------\n"
                "Given the context information and not prior knowledge, "
                "answer the query. If the context doesn't contain enough information, "
                "say so and provide what information is available.\n"
                f"Query: {query_str}\n"
                "Answer: "
            )
            
            ai_response = get_gemini_response(prompt)
            
            return {
                'query_type': 'vector',
                'results': results,
                'ai_response': ai_response,
                'filters_applied': filters,
                'total_results': len(results),
            }
            
        except Exception as e:
            logger.error(f"Vector query execution error: {e}")
            logger.exception("Vector query error")
            return {
                'query_type': 'vector',
                'results': [],
                'ai_response': f"An error occurred while searching: {str(e)}",
                'filters_applied': filters,
            }


class RouterQueryEngine:
    """
    Routes queries between SQL and Vector engines based on query intent
    """
    
    def __init__(self, embedding_service, session: AsyncSession):
        self.session = session
        self.sql_engine = SQLQueryEngine(session)
        self.vector_engine = VectorQueryEngine(embedding_service, session)
        self.classifier = QueryClassifier()
    
    async def query(self, query_str: str, filters: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """
        Route and execute query
        
        Args:
            query_str: The user query
            filters: Optional metadata filters
            
        Returns:
            Query results with AI response
        """
        # Extract force_sql_mode flag if present
        filters = filters or {}
        force_sql = filters.pop('force_sql_mode', False)
        
        # Classify query
        query_type = self.classifier.classify_query(query_str, force_sql=force_sql)
        
        if query_type == 'sql':
            # Execute SQL query
            result = await self.sql_engine.execute_query(query_str, filters)
            
            # Generate natural language response
            result['ai_response'] = self._format_sql_response(result, query_str)
            return result
        else:
            # Execute vector search
            return await self.vector_engine.execute_query(query_str, filters)
    
    def _format_sql_response(self, result: Dict[str, Any], query: str) -> str:
        """Format SQL results into natural language response"""
        
        parts = []
        
        if 'total_count' in result:
            parts.append(f"Found {result['total_count']} research documents matching your criteria.")
        
        if 'by_year' in result and result['by_year']:
            parts.append("\n\nBreakdown by year:")
            for item in result['by_year']:
                parts.append(f"  - {item['year']}: {item['count']} documents")
        
        if 'by_client_category' in result and result['by_client_category']:
            parts.append("\n\nBreakdown by client category:")
            for item in result['by_client_category'][:10]:
                parts.append(f"  - {item['category']}: {item['count']} documents")
        
        if 'by_study_type' in result and result['by_study_type']:
            parts.append("\n\nBreakdown by study type:")
            for item in result['by_study_type']:
                parts.append(f"  - {item['study_type']}: {item['count']} documents")
        
        if 'documents' in result and result['documents']:
            parts.append(f"\n\nShowing {len(result['documents'])} most recent documents:")
            for doc in result['documents'][:20]:
                title = doc.get('anonymized_title') or doc.get('file_name')
                year = doc.get('year_of_study', 'N/A')
                region = doc.get('study_region', 'N/A')
                parts.append(f"  - {title} ({year}, {region})")
        
        if 'error' in result:
            parts.append(f"\n\nNote: {result['error']}")
        
        # Add filters applied
        if result.get('filters_applied'):
            filters = result['filters_applied']
            filter_desc = []
            if filters.get('year_from') or filters.get('year_to'):
                year_range = f"{filters.get('year_from', 'start')} to {filters.get('year_to', 'present')}"
                filter_desc.append(f"years {year_range}")
            if filters.get('study_region'):
                filter_desc.append(f"region: {filters['study_region']}")
            if filter_desc:
                parts.append(f"\n\nFilters applied: {', '.join(filter_desc)}")
        
        return "".join(parts) if parts else "No results found."
