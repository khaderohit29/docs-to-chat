"""
Database connection and session management
"""
from psycopg_pool import AsyncConnectionPool
from psycopg.types.json import Jsonb
from typing import Optional
from api.config import settings
import logging

logger = logging.getLogger(__name__)

# Global connection pool
_pool: Optional[AsyncConnectionPool] = None


async def get_db_pool() -> AsyncConnectionPool:
    """Get or create database connection pool"""
    global _pool
    
    if _pool is None:
        try:
            _pool = AsyncConnectionPool(
                conninfo=settings.DATABASE_URL,
                min_size=2,
                max_size=10,
                timeout=30,  # Timeout for acquiring connection from pool
                max_idle=300,  # Close idle connections after 5 minutes
                max_lifetime=3600,  # Recycle connections after 1 hour
                reconnect_timeout=60,  # Timeout for reconnection attempts
                open=False  # Don't open in constructor
            )
            await _pool.open()  # Open explicitly
            
            # Register pgvector type
            async with _pool.connection() as conn:
                await conn.execute("CREATE EXTENSION IF NOT EXISTS vector")
                # pgvector arrays are automatically handled as text
            
            logger.info("Database connection pool created successfully")
        except Exception as e:
            logger.error(f"Failed to create database pool: {e}")
            raise
    
    return _pool


async def close_db_pool():
    """Close the database connection pool"""
    global _pool
    
    if _pool is not None:
        await _pool.close()
        _pool = None
        logger.info("Database connection pool closed")


async def get_db_connection():
    """Get a database connection from the pool"""
    pool = await get_db_pool()
    async with pool.connection() as connection:
        yield connection


