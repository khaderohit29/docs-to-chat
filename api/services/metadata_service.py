import logging
from typing import List, Dict, Any, Optional
from uuid import UUID
from psycopg_pool import AsyncConnectionPool
from psycopg.errors import UniqueViolation

logger = logging.getLogger(__name__)


class MetadataService:
    """Service for managing dynamic metadata options"""
    
    async def get_all_options(self, db_pool: AsyncConnectionPool) -> Dict[str, List[Dict[str, Any]]]:
        """
        Fetch all active metadata options grouped by category.
        
        Returns:
            Dict with category keys and list of options as values
        """
        try:
            async with db_pool.connection() as conn:
                async with conn.cursor() as cur:
                    await cur.execute("""
                        SELECT id, category, value, is_active
                        FROM metadata_options
                        WHERE is_active = true
                        ORDER BY category, value
                    """)
                    rows = await cur.fetchall()
                
                # Group by category
                result = {
                    'client_category': [],
                    'consumer_segment': [],
                    'methodology': [],
                    'study_type': [],
                    'misc_tag': []
                }
                
                for row in rows:
                    category = row[1]  # category column
                    if category in result:
                        result[category].append({
                            'id': str(row[0]),  # id column
                            'value': row[2],  # value column
                            'is_active': row[3]  # is_active column
                        })
                
                return result
                
        except Exception as e:
            logger.exception("Failed to fetch metadata options")
            raise
    
    async def get_options_by_category(
        self, 
        category: str, 
        db_pool: AsyncConnectionPool
    ) -> List[Dict[str, Any]]:
        """
        Fetch metadata options for a specific category.
        
        Args:
            category: The category to fetch ('client_category', 'consumer_segment', etc.)
            db_pool: Database connection pool
            
        Returns:
            List of option dictionaries
        """
        try:
            async with db_pool.connection() as conn:
                async with conn.cursor() as cur:
                    await cur.execute("""
                        SELECT id, value, is_active
                        FROM metadata_options
                        WHERE category = %s
                        ORDER BY value
                    """, (category,))
                    rows = await cur.fetchall()
                
                return [
                    {
                        'id': str(row[0]),
                        'value': row[1],
                        'is_active': row[2]
                    }
                    for row in rows
                ]
                
        except Exception as e:
            logger.exception(f"Failed to fetch options for category: {category}")
            raise
    
    async def create_option(
        self,
        category: str,
        value: str,
        db_pool: AsyncConnectionPool
    ) -> Dict[str, Any]:
        """
        Create a new metadata option.
        
        Args:
            category: Category type
            value: Actual value
            db_pool: Database connection pool
            
        Returns:
            Created option dictionary
        """
        try:
            async with db_pool.connection() as conn:
                async with conn.cursor() as cur:
                    await cur.execute("""
                        INSERT INTO metadata_options (category, value)
                        VALUES (%s, %s)
                        RETURNING id, category, value, is_active, created_at
                    """, (category, value))
                    row = await cur.fetchone()
                
                logger.info(f"Created metadata option: {category} - {value}")
                
                return {
                    'id': str(row[0]),
                    'category': row[1],
                    'value': row[2],
                    'is_active': row[3],
                    'created_at': row[4].isoformat()
                }
                
        except UniqueViolation:
            logger.warning(f"Option already exists: {category} - {value}")
            raise ValueError(f"Option with value '{value}' already exists in category '{category}'")
        except Exception as e:
            logger.exception("Failed to create metadata option")
            raise
    
    async def update_option(
        self,
        option_id: UUID,
        value: Optional[str],
        is_active: Optional[bool],
        db_pool: AsyncConnectionPool
    ) -> Dict[str, Any]:
        """
        Update an existing metadata option.
        
        Args:
            option_id: ID of the option to update
            value: New value (optional)
            is_active: Active status (optional)
            db_pool: Database connection pool
            
        Returns:
            Updated option dictionary
        """
        try:
            async with db_pool.connection() as conn:
                # Build dynamic update query
                updates = []
                params = []
                
                if value is not None:
                    updates.append("value = %s")
                    params.append(value)
                
                if is_active is not None:
                    updates.append("is_active = %s")
                    params.append(is_active)
                
                if not updates:
                    raise ValueError("No fields to update")
                
                params.append(option_id)
                query = f"""
                    UPDATE metadata_options
                    SET {', '.join(updates)}
                    WHERE id = %s
                    RETURNING id, category, value, is_active, updated_at
                """
                
                async with conn.cursor() as cur:
                    await cur.execute(query, params)
                    row = await cur.fetchone()
                
                if not row:
                    raise ValueError(f"Option with id {option_id} not found")
                
                logger.info(f"Updated metadata option: {option_id}")
                
                return {
                    'id': str(row[0]),
                    'category': row[1],
                    'value': row[2],
                    'is_active': row[3],
                    'updated_at': row[4].isoformat()
                }
                
        except Exception as e:
            logger.exception(f"Failed to update metadata option: {option_id}")
            raise
    
    async def delete_option(
        self,
        option_id: UUID,
        db_pool: AsyncConnectionPool
    ) -> bool:
        """
        Delete a metadata option (soft delete by setting is_active = false).
        
        Args:
            option_id: ID of the option to delete
            db_pool: Database connection pool
            
        Returns:
            True if deleted successfully
        """
        try:
            async with db_pool.connection() as conn:
                async with conn.cursor() as cur:
                    await cur.execute("""
                        UPDATE metadata_options
                        SET is_active = false
                        WHERE id = %s
                    """, (option_id,))
                    
                    if cur.rowcount == 0:
                        raise ValueError(f"Option with id {option_id} not found")
                
                logger.info(f"Deleted (soft) metadata option: {option_id}")
                return True
                
        except Exception as e:
            logger.exception(f"Failed to delete metadata option: {option_id}")
            raise


# Singleton instance
metadata_service = MetadataService()
