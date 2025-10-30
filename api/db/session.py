"""
Database Session Management for Neon Postgres

Provides async SQLAlchemy engine and session factory optimized for Neon.
"""
import sys
from typing import AsyncGenerator

from sqlalchemy import text
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import NullPool

from api.config import settings


def get_async_engine() -> AsyncEngine:
    """
    Create async SQLAlchemy engine optimized for Neon Postgres.
    
    Neon optimizations:
    - Smaller pool size (Neon auto-scales compute)
    - SSL required (handled in connection string)
    - Proper timeout handling
    - Connection pre-ping for serverless wake-up
    
    Returns:
        AsyncEngine: Configured async database engine
    """
    # Fix for Windows ProactorEventLoop issue with asyncpg
    if sys.platform == "win32":
        import asyncio
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    
    # Convert psycopg connection string to asyncpg format
    # Neon works with both, but asyncpg is faster for SQLAlchemy
    database_url = settings.DATABASE_URL
    
    # If using psycopg format, convert to asyncpg
    if database_url.startswith("postgresql://"):
        database_url = database_url.replace("postgresql://", "postgresql+asyncpg://", 1)
    elif database_url.startswith("postgres://"):
        database_url = database_url.replace("postgres://", "postgresql+asyncpg://", 1)
    
    # asyncpg doesn't support sslmode in URL - convert to connect_args
    # Remove sslmode/channel_binding from URL (asyncpg uses ssl=True instead)
    if "?sslmode=" in database_url or "&sslmode=" in database_url:
        # Remove SSL parameters from URL
        import re
        database_url = re.sub(r'[?&]sslmode=[^&]*', '', database_url)
        database_url = re.sub(r'[?&]channel_binding=[^&]*', '', database_url)
    
    engine = create_async_engine(
        database_url,
        echo=False,  # Set to True for SQL query debugging
        pool_size=5,  # Small pool for Neon serverless
        max_overflow=0,  # No overflow - Neon handles scaling
        pool_pre_ping=True,  # Verify connections before use (important for serverless)
        pool_recycle=1800,  # Recycle connections after 30 minutes
        connect_args={
            "ssl": True,  # asyncpg uses ssl=True instead of sslmode=require
            "server_settings": {
                "application_name": "quantum_api",
            },
            "timeout": 10,  # Connection timeout
            "command_timeout": 30,  # Query timeout
        },
    )
    
    return engine


# Global engine instance
engine = get_async_engine()

# Session factory
AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,  # Don't expire objects after commit
    autoflush=False,  # Manual control over flushing
    autocommit=False,  # Explicit transaction control
)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """
    FastAPI dependency for database sessions.
    
    Usage:
        @app.get("/items/")
        async def read_items(db: AsyncSession = Depends(get_db)):
            result = await db.execute(select(Item))
            return result.scalars().all()
    
    Yields:
        AsyncSession: Database session for the request
    """
    async with AsyncSessionLocal() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


async def init_db() -> None:
    """
    Initialize database - verify connection and extensions.
    Called on application startup.
    """
    async with engine.begin() as conn:
        # Verify connection
        await conn.execute(text("SELECT 1"))
        
        # Check pgvector extension
        result = await conn.execute(
            text("SELECT EXISTS(SELECT 1 FROM pg_extension WHERE extname = 'vector')")
        )
        row = result.fetchone()  # fetchone() is not async in SQLAlchemy 2.0
        if not row or not row[0]:
            raise RuntimeError(
                "pgvector extension not found. "
                "Please enable it in Neon Console: "
                "https://console.neon.tech/ -> Your Project -> Extensions"
            )


async def close_db() -> None:
    """
    Close database engine.
    Called on application shutdown.
    """
    await engine.dispose()

