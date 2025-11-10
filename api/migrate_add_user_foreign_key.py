#!/usr/bin/env python3
"""
Migration Script: Add foreign key constraint from documents.created_by to user.id

This migration adds:
1. Foreign key constraint: documents.created_by -> user.id
2. Ensures referential integrity between documents and users

Usage:
    cd api
    uv run python migrate_add_user_foreign_key.py
"""
import asyncio
import logging
import sys
from pathlib import Path

# Add parent directory to path
sys.path.insert(0, str(Path(__file__).parent.parent))

from sqlalchemy import text

from api.config import settings
from api.db import close_db, engine, init_db

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
logger = logging.getLogger(__name__)


async def check_foreign_key_exists(conn, constraint_name: str) -> bool:
    """Check if a foreign key constraint exists"""
    result = await conn.execute(
        text("""
            SELECT constraint_name 
            FROM information_schema.table_constraints 
            WHERE constraint_name = :constraint_name 
            AND constraint_type = 'FOREIGN KEY'
        """),
        {"constraint_name": constraint_name}
    )
    return result.fetchone() is not None


async def add_foreign_key_constraint():
    """Add foreign key constraint from documents.created_by to user.id"""
    logger.info("🔗 Adding foreign key constraint: documents.created_by -> user.id...")
    
    try:
        async with engine.begin() as conn:
            constraint_name = "fk_documents_created_by_user_id"
            
            # Check if constraint already exists
            if await check_foreign_key_exists(conn, constraint_name):
                logger.info(f"  ✓ Foreign key constraint '{constraint_name}' already exists")
                return True
            
            # Check if there are any documents with created_by values that don't exist in user table
            result = await conn.execute(
                text("""
                    SELECT COUNT(*) 
                    FROM documents d
                    WHERE d.created_by IS NOT NULL
                    AND NOT EXISTS (
                        SELECT 1 FROM "user" u WHERE u.id = d.created_by
                    )
                """)
            )
            orphan_count = result.scalar()
            
            if orphan_count > 0:
                logger.warning(f"  ⚠ Found {orphan_count} documents with created_by values that don't exist in user table")
                logger.warning("  Setting these to NULL to maintain referential integrity...")
                
                # Set orphaned created_by values to NULL
                await conn.execute(
                    text("""
                        UPDATE documents 
                        SET created_by = NULL
                        WHERE created_by IS NOT NULL
                        AND NOT EXISTS (
                            SELECT 1 FROM "user" u WHERE u.id = documents.created_by
                        )
                    """)
                )
                logger.info(f"  ✓ Updated {orphan_count} documents")
            
            # Add foreign key constraint
            await conn.execute(
                text(f"""
                    ALTER TABLE documents 
                    ADD CONSTRAINT {constraint_name}
                    FOREIGN KEY (created_by) 
                    REFERENCES "user"(id) 
                    ON DELETE SET NULL
                """)
            )
            logger.info(f"  ✓ Foreign key constraint '{constraint_name}' added successfully")
            
        return True
    except Exception as e:
        logger.error(f"  ❌ Failed to add foreign key constraint: {e}")
        return False


async def verify_migration():
    """Verify that the migration was successful"""
    logger.info("\n🔍 Verifying migration...")
    
    try:
        async with engine.begin() as conn:
            constraint_name = "fk_documents_created_by_user_id"
            
            # Check if foreign key exists
            if await check_foreign_key_exists(conn, constraint_name):
                logger.info(f"  ✓ Foreign key constraint '{constraint_name}' exists")
            else:
                logger.error(f"  ❌ Foreign key constraint '{constraint_name}' not found")
                return False
            
            # Check constraint details
            result = await conn.execute(
                text("""
                    SELECT 
                        tc.constraint_name,
                        kcu.column_name,
                        ccu.table_name AS foreign_table_name,
                        ccu.column_name AS foreign_column_name,
                        rc.delete_rule
                    FROM information_schema.table_constraints AS tc
                    JOIN information_schema.key_column_usage AS kcu
                      ON tc.constraint_name = kcu.constraint_name
                    JOIN information_schema.constraint_column_usage AS ccu
                      ON ccu.constraint_name = tc.constraint_name
                    JOIN information_schema.referential_constraints AS rc
                      ON rc.constraint_name = tc.constraint_name
                    WHERE tc.constraint_type = 'FOREIGN KEY'
                    AND tc.table_name = 'documents'
                    AND tc.constraint_name = :constraint_name
                """),
                {"constraint_name": constraint_name}
            )
            row = result.fetchone()
            
            if row:
                logger.info(f"  ✓ Constraint details:")
                logger.info(f"    - Column: {row[1]}")
                logger.info(f"    - References: {row[2]}.{row[3]}")
                logger.info(f"    - On delete: {row[4]}")
        
        return True
    except Exception as e:
        logger.error(f"  ❌ Verification failed: {e}")
        return False


async def main():
    """Main migration process"""
    logger.info("\n" + "=" * 60)
    logger.info("🚀 Migration: Add foreign key from documents.created_by to user.id")
    logger.info("=" * 60 + "\n")
    
    # Step 1: Verify connection
    logger.info("🔍 Verifying connection to database...")
    try:
        await init_db()
        async with engine.begin() as conn:
            result = await conn.execute(text("SELECT version()"))
            row = result.fetchone()
            logger.info(f"✓ Connected to database")
        logger.info("")
    except Exception as e:
        logger.error(f"❌ Failed to connect to database: {e}")
        logger.error("\nPlease check:")
        logger.error("  1. DATABASE_URI is set correctly in api/.env")
        logger.error("  2. Your database is accessible")
        return 1
    
    # Step 2: Add foreign key constraint
    if not await add_foreign_key_constraint():
        return 1
    
    logger.info("")
    
    # Step 3: Verify migration
    if not await verify_migration():
        return 1
    
    logger.info("\n" + "=" * 60)
    logger.info("✅ Migration completed successfully!")
    logger.info("=" * 60)
    logger.info("\n📌 The documents table now has:")
    logger.info("  - Foreign key: documents.created_by -> user.id")
    logger.info("  - On delete: SET NULL (user deletion won't delete documents)")
    logger.info("\n✨ Migration complete!")
    
    # Close database connections before event loop closes
    try:
        await close_db()
    except Exception as e:
        # Log but don't fail - cleanup errors are non-critical
        logger.debug(f"Error during database cleanup: {e}")
    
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

