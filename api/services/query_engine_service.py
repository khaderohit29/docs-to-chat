"""
Custom Query Engine with Routing and Metadata Filtering

Intelligent query engine that routes between vector search and SQL queries.
Uses Gemini for LLM operations and psycopg3 for database.
"""

import re
import logging
from typing import List, Dict, Any, Optional

from api.services.db_connection import db_manager
from api.services.gemini_service import get_gemini_response
from api.config import settings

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
    def build_filter_sql(filters: Dict[str, Any]) -> tuple[str, List[Any]]:
        """
        Build SQL WHERE clause from filters
        
        Args:
            filters: Dictionary of filter key-value pairs
            
        Returns:
            Tuple of (where_clause, parameters)
        """
        conditions = []
        params = []
        
        # Handle None or empty filters
        if not filters:
            return "1=1", []
        
        # Validate filters dictionary
        if not isinstance(filters, dict):
            logger.warning(f"Invalid filters type: {type(filters)}, expected dict")
            return "1=1", []
        
        # Year range filters
        if 'year_from' in filters and filters['year_from'] and str(filters['year_from']).strip():
            try:
                year_from = int(str(filters['year_from']).strip())
                conditions.append(f"CAST(year_of_study AS INTEGER) >= %s")
                params.append(year_from)
            except (ValueError, TypeError) as e:
                logger.warning(f"Invalid year_from value: {filters['year_from']}, error: {e}")
            
        if 'year_to' in filters and filters['year_to'] and str(filters['year_to']).strip():
            try:
                year_to = int(str(filters['year_to']).strip())
                conditions.append(f"CAST(year_of_study AS INTEGER) <= %s")
                params.append(year_to)
            except (ValueError, TypeError) as e:
                logger.warning(f"Invalid year_to value: {filters['year_to']}, error: {e}")
        
        # Study region filter (case-insensitive partial match)
        if 'study_region' in filters and filters['study_region'] and str(filters['study_region']).strip():
            try:
                conditions.append(f"LOWER(study_region) LIKE LOWER(%s)")
                params.append(f"%{filters['study_region']}%")
            except Exception as e:
                logger.warning(f"Error processing study_region filter: {e}")
        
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
                        conditions.append(f"{db_field} && %s")
                        params.append(valid_values)
                    except Exception as e:
                        logger.warning(f"Error processing array filter {filter_key}: {e}")
                        continue
        
        # Handle additional text filters
        for filter_key, db_field in text_fields.items():
            if filter_key in filters and filters[filter_key] and str(filters[filter_key]).strip():
                try:
                    conditions.append(f"LOWER({db_field}) LIKE LOWER(%s)")
                    params.append(f"%{filters[filter_key]}%")
                except Exception as e:
                    logger.warning(f"Error processing text filter {filter_key}: {e}")
                    continue
        
        where_clause = " AND ".join(conditions) if conditions else "1=1"
        logger.info(f"Built filter SQL: {where_clause} with {len(params)} params")
        logger.debug(f"Filter conditions: {conditions}")
        logger.debug(f"Filter parameters: {params}")
        return where_clause, params


class SQLQueryEngine:
    """Executes SQL queries for statistics and counts"""
    
    def execute_query(self, query: str, filters: Dict[str, Any]) -> Dict[str, Any]:
        """
        Execute a statistical SQL query with filters
        
        Args:
            query: The user query
            filters: Metadata filters
            
        Returns:
            Dictionary with query results
        """
        query_lower = query.lower()
        
        # Build filter clause
        where_clause, params = MetadataFilterBuilder.build_filter_sql(filters)
        
        result = {
            'query_type': 'sql',
            'filters_applied': filters,
        }
        
        try:
            with db_manager.get_connection() as conn:
                with conn.cursor() as cur:
                    # Count total documents matching filters
                    if any(keyword in query_lower for keyword in ['how many', 'count', 'number of', 'total']):
                        sql = f"""
                            SELECT COUNT(*) as total_count
                            FROM documents
                            WHERE {where_clause}
                        """
                        cur.execute(sql, params)
                        row = cur.fetchone()
                        result['total_count'] = row['total_count'] if row else 0
                        
                        # Get breakdown by year if requested
                        if 'year' in query_lower or 'timeline' in query_lower:
                            sql = f"""
                                SELECT year_of_study, COUNT(*) as count
                                FROM documents
                                WHERE {where_clause}
                                GROUP BY year_of_study
                                ORDER BY CAST(year_of_study AS INTEGER)
                            """
                            cur.execute(sql, params)
                            result['by_year'] = [
                                {'year': row['year_of_study'], 'count': row['count']} 
                                for row in cur.fetchall()
                            ]
                        
                        # Get breakdown by client category if requested
                        if 'client' in query_lower or 'category' in query_lower:
                            sql = f"""
                                SELECT UNNEST(client_categories) as category, COUNT(*) as count
                                FROM documents
                                WHERE {where_clause} AND client_categories IS NOT NULL AND array_length(client_categories, 1) > 0
                                GROUP BY category
                                ORDER BY count DESC
                            """
                            cur.execute(sql, params)
                            result['by_client_category'] = [
                                {'category': row['category'], 'count': row['count']} 
                                for row in cur.fetchall()
                            ]
                        
                        # Get breakdown by study type
                        if 'study type' in query_lower or 'research type' in query_lower:
                            sql = f"""
                                SELECT UNNEST(study_types) as study_type, COUNT(*) as count
                                FROM documents
                                WHERE {where_clause} AND study_types IS NOT NULL AND array_length(study_types, 1) > 0
                                GROUP BY study_type
                                ORDER BY count DESC
                            """
                            cur.execute(sql, params)
                            result['by_study_type'] = [
                                {'study_type': row['study_type'], 'count': row['count']} 
                                for row in cur.fetchall()
                            ]
                    
                    # List documents matching filters
                    elif 'list' in query_lower or 'show' in query_lower:
                        sql = f"""
                            SELECT id, file_name, anonymized_title, year_of_study, 
                                   study_region, client_categories, study_types, 
                                   research_methodologies, consumer_segments, 
                                   miscellaneous_tags, status, created_at
                            FROM documents
                            WHERE {where_clause}
                            ORDER BY created_at DESC
                            LIMIT 50
                        """
                        cur.execute(sql, params)
                        result['documents'] = [
                            {
                                'id': str(row['id']),
                                'file_name': row['file_name'],
                                'anonymized_title': row['anonymized_title'],
                                'year_of_study': row['year_of_study'],
                                'study_region': row['study_region'],
                                'client_categories': row['client_categories'],
                                'study_types': row['study_types'],
                                'research_methodologies': row['research_methodologies'],
                                'consumer_segments': row['consumer_segments'],
                                'miscellaneous_tags': row['miscellaneous_tags'],
                                'status': row['status'],
                                'created_at': row['created_at'].isoformat() if row['created_at'] else None,
                            }
                            for row in cur.fetchall()
                        ]
            
        except Exception as e:
            logger.error(f"SQL query execution error: {e}")
            result['error'] = str(e)
        
        return result


class VectorQueryEngine:
    """Custom vector query engine with metadata filtering"""
    
    def __init__(self, embedding_service):
        self.embedding_service = embedding_service
    
    def execute_query(self, query_str: str, filters: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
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
            query_embedding = self.embedding_service.generate_embedding(query_str)
            
            # Build metadata filter SQL
            filter_clause, filter_params = MetadataFilterBuilder.build_filter_sql(filters or {})
            
            # Query with cosine similarity and metadata filters
            with db_manager.get_connection() as conn:
                with conn.cursor() as cur:
                    sql = f"""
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
                            1 - (dc.embedding <=> %s::vector) as similarity
                        FROM document_chunks dc
                        JOIN documents d ON dc.document_id = d.id
                        WHERE {filter_clause}
                        ORDER BY dc.embedding <=> %s::vector
                    """
                    
                    # Combine embedding with filter params
                    all_params = [query_embedding] + filter_params + [query_embedding]
                    
                    cur.execute(sql, all_params)
                    rows = cur.fetchall()
            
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
                    'chunk_id': str(row['id']),
                    'chunk_text': row['chunk_text'],
                    'enriched_text': row['enriched_text'],
                    'file_name': row['file_name'],
                    'anonymized_title': row['anonymized_title'],
                    'year_of_study': row['year_of_study'],
                    'study_region': row['study_region'],
                    'client_categories': row['client_categories'],
                    'study_types': row['study_types'],
                    'research_methodologies': row['research_methodologies'],
                    'consumer_segments': row['consumer_segments'],
                    'miscellaneous_tags': row['miscellaneous_tags'],
                    'document_description': row['document_description'],
                    'status': row['status'],
                    'similarity': float(row['similarity']),
                }
                results.append(chunk_info)
                
                # Build context string
                context_parts = [
                    f"Document: {row['anonymized_title'] or row['file_name']}",
                ]
                if row['year_of_study']:
                    context_parts.append(f"Year: {row['year_of_study']}")
                if row['study_region']:
                    context_parts.append(f"Region: {row['study_region']}")
                if row['document_description']:
                    context_parts.append(f"Description: {row['document_description']}")
                
                context_parts.append(f"\nContent: {row['enriched_text']}")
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
            return {
                'query_type': 'vector',
                'results': [],
                'ai_response': f"An error occurred while searching: {str(e)}",
                'error': str(e),
            }


class RouterQueryEngine:
    """
    Routes queries between SQL and Vector engines based on query intent
    """
    
    def __init__(self, embedding_service):
        self.sql_engine = SQLQueryEngine()
        self.vector_engine = VectorQueryEngine(embedding_service)
        self.classifier = QueryClassifier()
    
    def query(self, query_str: str, filters: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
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
            result = self.sql_engine.execute_query(query_str, filters)
            
            # Generate natural language response
            result['ai_response'] = self._format_sql_response(result, query_str)
            return result
        else:
            # Execute vector search
            return self.vector_engine.execute_query(query_str, filters)
    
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
