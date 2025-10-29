"""
Database connection and session management for Neon Postgres

Optimized for Neon's serverless architecture with:
- Smaller connection pool (Neon auto-scales)
- Proper SSL configuration
- Connection retry logic for serverless sleep/wake
- Efficient timeout handling
"""
from psycopg_pool import AsyncConnectionPool
from psycopg.types.json import Jsonb
from typing import Optional
from api.config import settings
import logging
import asyncio
import sys

logger = logging.getLogger(__name__)

# Global connection pool
_pool: Optional[AsyncConnectionPool] = None


async def get_db_pool() -> AsyncConnectionPool:
    """
    Get or create database connection pool optimized for Neon.
    
    Neon-specific optimizations:
    - Smaller pool size (2-5 connections) - Neon auto-scales compute
    - Shorter idle timeout - Neon may sleep inactive databases
    - Retry logic for connection recovery after serverless sleep
    
    Returns:
        AsyncConnectionPool: Database connection pool
    """
    global _pool
    
    # Fix for Windows ProactorEventLoop issue with psycopg3
    if sys.platform == "win32":
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    
    if _pool is None:
        try:
            _pool = AsyncConnectionPool(
                conninfo=settings.DATABASE_URL,
                min_size=1,  # Smaller min for serverless - Neon scales automatically
                max_size=5,  # Reduced max - Neon handles load at compute level
                timeout=10,  # Faster timeout for acquiring from pool
                max_idle=180,  # 3 minutes - close idle connections faster for serverless
                max_lifetime=1800,  # 30 minutes - recycle connections more frequently
                reconnect_timeout=30,  # Faster reconnection for serverless wake-up
                open=False
            )
            await _pool.open()
            
            # Verify connection with retry logic
            max_retries = 3
            for attempt in range(max_retries):
                try:
                    async with _pool.connection() as conn:
                        # Test connection and verify pgvector extension
                        # Note: pgvector extension should be enabled in Neon console first
                        await conn.execute("SELECT 1")
                        
                        # Verify pgvector is available (don't create it - must be pre-enabled)
                        result = await conn.execute(
                            "SELECT EXISTS(SELECT 1 FROM pg_extension WHERE extname = 'vector')"
                        )
                        row = await result.fetchone()
                        if not row or not row[0]:
                            logger.warning(
                                "pgvector extension not found. "
                                "Please enable it in Neon console: "
                                "https://console.neon.tech/ -> Your Project -> Extensions"
                            )
                    
                    logger.info("✓ Neon database connection pool initialized successfully")
                    break
                except Exception as e:
                    if attempt < max_retries - 1:
                        logger.warning(f"Connection attempt {attempt + 1} failed, retrying... ({e})")
                        await asyncio.sleep(2 ** attempt)  # Exponential backoff
                    else:
                        raise
                        
        except Exception as e:
            logger.error(f"Failed to create Neon database pool: {e}")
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


