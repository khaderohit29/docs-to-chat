#!/usr/bin/env python3
"""
One-time migration script to set up Neon database schema

This script should be run ONCE after creating your Neon project to:
1. Enable pgvector extension (if not already enabled)
2. Create tables and indexes
3. Insert default metadata options

Prerequisites:
- Neon project created at https://console.neon.tech/
- DATABASE_URI set in api/.env file
- pgvector extension enabled in Neon console (recommended)

Usage:
    cd api
    python migrate_to_neon.py
"""

import sys
import os
import asyncio
import logging

# Add parent directory to path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from api.config import settings
from api.database import get_db_pool

logging.basicConfig(level=logging.INFO, format='%(levelname)s: %(message)s')
logger = logging.getLogger(__name__)


# SQL Schema from init.sql
SCHEMA_SQL = """
-- Enable pgvector extension (if you haven't done it in Neon console)
CREATE EXTENSION IF NOT EXISTS vector;

-- Create documents table (parent document metadata)
CREATE TABLE IF NOT EXISTS documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- File information
    file_name VARCHAR(500) NOT NULL,
    file_type VARCHAR(50),
    file_size BIGINT,
    processing_method VARCHAR(50),
    
    -- Metadata fields (matching form field names)
    anonymized_title TEXT,
    year_of_study VARCHAR(10),
    study_region VARCHAR(100),
    status VARCHAR(50) DEFAULT 'uploaded',
    
    -- Multi-select fields (arrays)
    client_categories TEXT[],
    study_types TEXT[],
    research_methodologies TEXT[],
    consumer_segments TEXT[],
    miscellaneous_tags TEXT[],
    
    -- Anonymized content (full text)
    anonymized_text TEXT,
    document_description TEXT,
    
    -- Company jargons (stored as JSONB)
    jargons JSONB,
    
    -- Chunk count
    total_chunks INTEGER DEFAULT 0,
    
    -- Timestamps
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Create document_chunks table (individual chunks with embeddings)
CREATE TABLE IF NOT EXISTS document_chunks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    
    -- Chunk information
    chunk_index INTEGER NOT NULL,
    chunk_text TEXT NOT NULL,
    enriched_text TEXT NOT NULL,
    embedding vector(1536),
    
    -- Timestamps
    created_at TIMESTAMP DEFAULT NOW(),
    
    -- Unique constraint to prevent duplicate chunks
    UNIQUE(document_id, chunk_index)
);

-- Create indexes for document_chunks
CREATE INDEX IF NOT EXISTS chunks_embedding_idx ON document_chunks 
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);

CREATE INDEX IF NOT EXISTS chunks_document_id_idx ON document_chunks (document_id);
CREATE INDEX IF NOT EXISTS chunks_chunk_index_idx ON document_chunks (document_id, chunk_index);

-- Create index on created_at for sorting
CREATE INDEX IF NOT EXISTS documents_created_at_idx ON documents (created_at DESC);

-- Create index on status for filtering
CREATE INDEX IF NOT EXISTS documents_status_idx ON documents (status);

-- Create indexes on multi-select fields for filtering
CREATE INDEX IF NOT EXISTS documents_client_categories_idx ON documents USING GIN (client_categories);
CREATE INDEX IF NOT EXISTS documents_study_types_idx ON documents USING GIN (study_types);
CREATE INDEX IF NOT EXISTS documents_research_methodologies_idx ON documents USING GIN (research_methodologies);
CREATE INDEX IF NOT EXISTS documents_consumer_segments_idx ON documents USING GIN (consumer_segments);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger to automatically update updated_at
DROP TRIGGER IF EXISTS update_documents_updated_at ON documents;
CREATE TRIGGER update_documents_updated_at 
    BEFORE UPDATE ON documents 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Create a view for document search
CREATE OR REPLACE VIEW documents_summary AS
SELECT 
    id,
    file_name,
    anonymized_title,
    year_of_study,
    client_categories,
    study_types,
    research_methodologies,
    consumer_segments,
    study_region,
    status,
    created_at,
    updated_at
FROM documents
ORDER BY created_at DESC;

-- Create metadata_options table for dynamic metadata management
CREATE TABLE IF NOT EXISTS metadata_options (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category VARCHAR(50) NOT NULL,
    value VARCHAR(200) NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    
    -- Unique constraint: one value per category
    UNIQUE(category, value)
);

-- Create index on category for faster filtering
CREATE INDEX IF NOT EXISTS metadata_options_category_idx ON metadata_options (category);
CREATE INDEX IF NOT EXISTS metadata_options_active_idx ON metadata_options (is_active);

-- Trigger to automatically update updated_at for metadata_options
DROP TRIGGER IF EXISTS update_metadata_options_updated_at ON metadata_options;
CREATE TRIGGER update_metadata_options_updated_at 
    BEFORE UPDATE ON metadata_options 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();
"""

# Default metadata to insert
DEFAULT_METADATA_SQL = """
-- Insert default metadata options
INSERT INTO metadata_options (category, value) VALUES
-- Client Categories
('client_category', 'FMCG'),
('client_category', 'Automotive'),
('client_category', 'Hospitality'),
('client_category', 'NGO'),
('client_category', 'Technology'),
('client_category', 'Finance'),
('client_category', 'Healthcare'),
('client_category', 'Retail'),
('client_category', 'Energy'),
('client_category', 'Telecom'),

-- Consumer Segments
('consumer_segment', 'Senior'),
('consumer_segment', 'Gen Z'),
('consumer_segment', 'HB (high-builder)'),

-- Research Methodologies
('methodology', 'Semiotic Analysis'),
('methodology', 'IDIs'),
('methodology', 'Quantitative Survey'),

-- Study Types
('study_type', 'Innovation Study'),
('study_type', 'Consumer Research Study'),
('study_type', 'Strategic Report'),

-- Miscellaneous Tags
('misc_tag', 'Award-winning'),
('misc_tag', 'Exploratory Study'),
('misc_tag', 'New Methodology')

ON CONFLICT (category, value) DO NOTHING;
"""


async def verify_connection():
    """Verify we can connect to Neon"""
    logger.info("🔍 Verifying connection to Neon...")
    try:
        pool = await get_db_pool()
        async with pool.connection() as conn:
            result = await conn.execute("SELECT version()")
            row = await result.fetchone()
            logger.info(f"✓ Connected to: {row[0][:80]}...")
        return True
    except Exception as e:
        logger.error(f"❌ Failed to connect to Neon: {e}")
        logger.error("\nPlease check:")
        logger.error("  1. DATABASE_URI is set correctly in api/.env")
        logger.error("  2. Your Neon project is active")
        logger.error("  3. Connection string includes ?sslmode=require")
        return False


async def check_pgvector():
    """Check if pgvector extension is enabled"""
    logger.info("🔍 Checking pgvector extension...")
    try:
        pool = await get_db_pool()
        async with pool.connection() as conn:
            result = await conn.execute(
                "SELECT EXISTS(SELECT 1 FROM pg_extension WHERE extname = 'vector')"
            )
            row = await result.fetchone()
            if row and row[0]:
                logger.info("✓ pgvector extension is enabled")
                return True
            else:
                logger.warning("⚠ pgvector extension is not enabled")
                logger.warning("  Enable it in Neon Console:")
                logger.warning("  https://console.neon.tech/ -> Your Project -> Extensions")
                return False
    except Exception as e:
        logger.error(f"❌ Error checking pgvector: {e}")
        return False


async def run_migration():
    """Run the database migration"""
    logger.info("\n" + "="*60)
    logger.info("🚀 Starting Neon Database Migration")
    logger.info("="*60 + "\n")
    
    # Step 1: Verify connection
    if not await verify_connection():
        return False
    
    # Step 2: Check pgvector
    await check_pgvector()
    
    # Step 3: Create schema
    logger.info("\n📊 Creating database schema...")
    try:
        pool = await get_db_pool()
        async with pool.connection() as conn:
            # Execute schema creation
            await conn.execute(SCHEMA_SQL)
            await conn.commit()
            logger.info("✓ Schema created successfully")
            
            # Insert default metadata
            logger.info("\n📝 Inserting default metadata options...")
            await conn.execute(DEFAULT_METADATA_SQL)
            await conn.commit()
            logger.info("✓ Default metadata inserted")
            
    except Exception as e:
        logger.error(f"❌ Migration failed: {e}")
        return False
    
    # Step 4: Verify tables
    logger.info("\n🔍 Verifying tables...")
    try:
        async with pool.connection() as conn:
            result = await conn.execute("""
                SELECT table_name 
                FROM information_schema.tables 
                WHERE table_schema = 'public' 
                AND table_type = 'BASE TABLE'
                ORDER BY table_name
            """)
            tables = [row[0] for row in await result.fetchall()]
            
            expected_tables = ['documents', 'document_chunks', 'metadata_options']
            for table in expected_tables:
                if table in tables:
                    logger.info(f"  ✓ {table}")
                else:
                    logger.warning(f"  ⚠ {table} - not found")
            
            # Count default metadata
            result = await conn.execute("SELECT COUNT(*) FROM metadata_options")
            count = (await result.fetchone())[0]
            logger.info(f"\n✓ {count} metadata options loaded")
            
    except Exception as e:
        logger.error(f"❌ Verification failed: {e}")
        return False
    
    logger.info("\n" + "="*60)
    logger.info("✅ Migration completed successfully!")
    logger.info("="*60)
    logger.info("\n📌 Next steps:")
    logger.info("  1. Start the API: python run.py")
    logger.info("  2. Start the frontend: npm run dev (from project root)")
    logger.info("  3. Upload documents via /ingest page")
    logger.info("\n🗑️  You can now safely delete:")
    logger.info("  - docker-compose.yml")
    logger.info("  - init.sql")
    logger.info("  - This migration script (api/migrate_to_neon.py)")
    
    return True


async def main():
    """Main entry point"""
    try:
        success = await run_migration()
        return 0 if success else 1
    except KeyboardInterrupt:
        logger.info("\n\n⚠ Migration cancelled by user")
        return 1
    except Exception as e:
        logger.error(f"\n❌ Unexpected error: {e}")
        import traceback
        traceback.print_exc()
        return 1


if __name__ == "__main__":
    # Fix for Windows ProactorEventLoop issue with psycopg3
    if sys.platform == "win32":
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    
    exit_code = asyncio.run(main())
    sys.exit(exit_code)

