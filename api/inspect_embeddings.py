#!/usr/bin/env python3
"""Inspect actual embedding values in database"""
import asyncio
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import text
from api.db.session import get_db


async def inspect():
    async for session in get_db():
        print("\n" + "="*80)
        print("INSPECTING STORED EMBEDDINGS")
        print("="*80 + "\n")
        
        # Get raw embedding data
        result = await session.execute(text("""
            SELECT 
                id,
                chunk_index,
                embedding::text as embedding_text
            FROM document_chunks
            WHERE embedding IS NOT NULL
            LIMIT 1
        """))
        
        row = result.fetchone()
        if row:
            print(f"Chunk ID: {row[0]}")
            print(f"Chunk Index: {row[1]}")
            print(f"\nEmbedding as text (first 500 chars):")
            print(row[2][:500])
            print(f"\n...({len(row[2])} total chars)")
            
            # Check if it starts with [ and ends with ]
            emb_str = row[2]
            print(f"\nFormat check:")
            print(f"  Starts with '[': {emb_str.startswith('[')}")
            print(f"  Ends with ']': {emb_str.strip().endswith(']')}")
            
            # Count commas (should be 1535 for 1536 dimensions)
            comma_count = emb_str.count(',')
            print(f"  Comma count: {comma_count} (expected 1535 for 1536 dims)")
            
            # Try to parse first few values
            if emb_str.startswith('['):
                values_part = emb_str[1:emb_str.find(']')]
                first_values = values_part.split(',')[:5]
                print(f"  First 5 values: {first_values}")
        else:
            print("No embeddings found")
        
        print("\n" + "="*80)
        
        break


if __name__ == "__main__":
    asyncio.run(inspect())

