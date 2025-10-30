#!/usr/bin/env python3
"""
SQLAlchemy-based Migration Script for Neon

Uses SQLAlchemy models to create database schema (clean approach).
Run this ONCE to set up your Neon database.

Usage:
    cd api
    uv run python migrate_sqlalchemy.py
"""
import asyncio
import logging
import sys
from pathlib import Path

# Add parent directory to path
sys.path.insert(0, str(Path(__file__).parent.parent))

from sqlalchemy import text

from api.config import settings
from api.db import Base, close_db, engine, init_db
from api.enums import (
    DEFAULT_CLIENT_CATEGORIES,
    DEFAULT_CONSUMER_SEGMENTS,
    DEFAULT_METHODOLOGIES,
    DEFAULT_MISC_TAGS,
    DEFAULT_STUDY_TYPES,
)

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
logger = logging.getLogger(__name__)


async def verify_connection():
    """Verify connection to Neon"""
    logger.info("🔍 Verifying connection to Neon...")
    try:
        await init_db()
        async with engine.begin() as conn:
            result = await conn.execute(text("SELECT version()"))
            row = result.fetchone()
            logger.info(f"✓ Connected to: {row[0][:80]}...")
        return True
    except Exception as e:
        logger.error(f"❌ Failed to connect to Neon: {e}")
        logger.error("\nPlease check:")
        logger.error("  1. DATABASE_URI is set correctly in api/.env")
        logger.error("  2. Your Neon project is active")
        logger.error("  3. Connection string includes ?sslmode=require")
        return False


async def create_tables():
    """Create all tables using SQLAlchemy models"""
    logger.info("\n📊 Creating database schema using SQLAlchemy models...")
    try:
        async with engine.begin() as conn:
            # Create all tables
            await conn.run_sync(Base.metadata.create_all)
            logger.info("✓ All tables created successfully")
        return True
    except Exception as e:
        logger.error(f"❌ Failed to create tables: {e}")
        return False


async def insert_default_metadata():
    """Insert default metadata options"""
    logger.info("\n📝 Inserting default metadata options...")
    
    from api.db import AsyncSessionLocal
    from api.repositories import MetadataRepository
    
    try:
        async with AsyncSessionLocal() as session:
            repo = MetadataRepository(session)
            
            total_inserted = 0
            
            # Insert client categories
            for value in DEFAULT_CLIENT_CATEGORIES:
                try:
                    await repo.create("client_category", value)
                    total_inserted += 1
                except ValueError:
                    pass  # Already exists
            
            # Insert consumer segments
            for value in DEFAULT_CONSUMER_SEGMENTS:
                try:
                    await repo.create("consumer_segment", value)
                    total_inserted += 1
                except ValueError:
                    pass
            
            # Insert methodologies
            for value in DEFAULT_METHODOLOGIES:
                try:
                    await repo.create("methodology", value)
                    total_inserted += 1
                except ValueError:
                    pass
            
            # Insert study types
            for value in DEFAULT_STUDY_TYPES:
                try:
                    await repo.create("study_type", value)
                    total_inserted += 1
                except ValueError:
                    pass
            
            # Insert misc tags
            for value in DEFAULT_MISC_TAGS:
                try:
                    await repo.create("misc_tag", value)
                    total_inserted += 1
                except ValueError:
                    pass
            
            logger.info(f"✓ Inserted {total_inserted} new metadata options")
        
        return True
    except Exception as e:
        logger.error(f"❌ Failed to insert metadata: {e}")
        return False


async def verify_schema():
    """Verify tables and indexes exist"""
    logger.info("\n🔍 Verifying schema...")
    
    try:
        async with engine.begin() as conn:
            # Check tables
            result = await conn.execute(
                text("""
                    SELECT table_name 
                    FROM information_schema.tables 
                    WHERE table_schema = 'public' 
                    AND table_type = 'BASE TABLE'
                    ORDER BY table_name
                """)
            )
            tables = [row[0] for row in result.fetchall()]
            
            expected_tables = ["documents", "document_chunks", "metadata_options"]
            for table in expected_tables:
                if table in tables:
                    logger.info(f"  ✓ {table}")
                else:
                    logger.warning(f"  ⚠ {table} - not found")
            
            # Count metadata options
            from api.db import AsyncSessionLocal
            from api.repositories import MetadataRepository
            
            async with AsyncSessionLocal() as session:
                repo = MetadataRepository(session)
                all_options = await repo.get_all(active_only=True)
                logger.info(f"\n✓ {len(all_options)} active metadata options")
        
        return True
    except Exception as e:
        logger.error(f"❌ Verification failed: {e}")
        return False


async def main():
    """Main migration process"""
    logger.info("\n" + "=" * 60)
    logger.info("🚀 SQLAlchemy-based Neon Database Migration")
    logger.info("=" * 60 + "\n")
    
    # Step 1: Verify connection
    if not await verify_connection():
        return 1
    
    # Step 2: Create tables
    if not await create_tables():
        return 1
    
    # Step 3: Insert default metadata
    if not await insert_default_metadata():
        return 1
    
    # Step 4: Verify schema
    if not await verify_schema():
        return 1
    
    logger.info("\n" + "=" * 60)
    logger.info("✅ Migration completed successfully!")
    logger.info("=" * 60)
    logger.info("\n📌 Next steps:")
    logger.info("  1. Start the API: uv run python run.py")
    logger.info("  2. Start the frontend: npm run dev (from project root)")
    logger.info("  3. Upload documents via /ingest page")
    logger.info("\n✨ Your database is ready!")
    
    return 0


if __name__ == "__main__":
    try:
        exit_code = asyncio.run(main())
        sys.exit(exit_code)
    except KeyboardInterrupt:
        logger.info("\n\n⚠ Migration cancelled by user")
        sys.exit(1)
    except Exception as e:
        logger.error(f"\n❌ Unexpected error: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
    finally:
        asyncio.run(close_db())



