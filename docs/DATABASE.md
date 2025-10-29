# Database Schema

## Overview

Quantum uses **[Neon Serverless Postgres](https://neon.tech)** with the pgvector extension for vector similarity search.

### Why Neon?

- **Serverless** - Automatically scales compute based on load
- **pgvector Native** - Built-in support for vector embeddings
- **Instant Setup** - No infrastructure management required
- **Autoscaling** - Handles traffic spikes automatically
- **Point-in-Time Recovery** - Built-in backups and rollbacks
- **Connection Pooling** - Efficient connection management at the platform level

### Connection Details

```bash
# Connection String Format
DATABASE_URI=postgresql://user:password@ep-xxx.region.aws.neon.tech/quantum?sslmode=require

# SSL is required for Neon connections
# Connection pooling is handled by Neon automatically
```

## Extensions

**pgvector** (Required - Enable in Neon Console)

```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

**Enable in Neon Console:**
1. Go to https://console.neon.tech/
2. Select your project
3. Navigate to **Extensions** tab
4. Enable **pgvector**

**Capabilities:**
- Storage of high-dimensional vectors (up to 16,000 dimensions)
- Cosine similarity search using `<=>` operator
- Efficient indexing with IVFFlat and HNSW
- Optimized for RAG (Retrieval-Augmented Generation) applications

---

## Tables

### documents

Parent table storing document metadata.

```sql
CREATE TABLE documents (
    -- Identity
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- File Information
    file_name TEXT NOT NULL,
    file_type TEXT,
    file_size INTEGER,
    processing_method TEXT,
    
    -- Metadata Fields
    anonymized_title TEXT,
    year_of_study TEXT,
    study_region TEXT,
    status TEXT DEFAULT 'uploaded',
    
    -- Multi-select Fields (Arrays)
    client_categories TEXT[] DEFAULT '{}',
    study_types TEXT[] DEFAULT '{}',
    research_methodologies TEXT[] DEFAULT '{}',
    consumer_segments TEXT[] DEFAULT '{}',
    miscellaneous_tags TEXT[] DEFAULT '{}',
    
    -- Content
    anonymized_text TEXT NOT NULL,
    document_description TEXT,
    
    -- Jargons (JSONB)
    jargons JSONB DEFAULT '[]',
    
    -- Statistics
    total_chunks INTEGER DEFAULT 0,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

**Indexes:**
```sql
CREATE INDEX idx_documents_client_categories ON documents USING GIN (client_categories);
CREATE INDEX idx_documents_study_types ON documents USING GIN (study_types);
CREATE INDEX idx_documents_year ON documents (year_of_study);
CREATE INDEX idx_documents_created_at ON documents (created_at DESC);
```

**Example Record:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "file_name": "market_research_2024.pdf",
  "file_type": "pdf",
  "file_size": 1024000,
  "processing_method": "image_based",
  "anonymized_title": "Consumer Preferences Study 2024",
  "year_of_study": "2024",
  "study_region": "United States",
  "status": "completed",
  "client_categories": ["FMCG", "Retail"],
  "study_types": ["Qualitative"],
  "research_methodologies": ["Interviews", "Focus Groups"],
  "consumer_segments": ["Adults 25-45"],
  "miscellaneous_tags": ["Brand Study"],
  "anonymized_text": "## Executive Summary\n\nThis research...",
  "document_description": "This document is a comprehensive...",
  "jargons": [
    {"jargon": "Acme", "replacement": "Company"},
    {"jargon": "Widget", "replacement": "Product"}
  ],
  "total_chunks": 15,
  "created_at": "2024-01-15T10:30:00Z",
  "updated_at": "2024-01-15T10:30:00Z"
}
```

---

### document_chunks

Child table storing text chunks with vector embeddings.

```sql
CREATE TABLE document_chunks (
    -- Identity
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Foreign Key
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    
    -- Chunk Information
    chunk_index INTEGER NOT NULL,
    chunk_text TEXT NOT NULL,
    enriched_text TEXT NOT NULL,
    
    -- Vector Embedding (1536 dimensions for BGE-base-en-v1.5)
    embedding vector(1536) NOT NULL,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

**Indexes:**
```sql
CREATE INDEX idx_chunks_document_id ON document_chunks (document_id);
CREATE INDEX idx_chunks_embedding ON document_chunks USING ivfflat (embedding vector_cosine_ops);
```

**Notes:**
- `chunk_text` - Original chunk text
- `enriched_text` - Context-enriched text (with surrounding context)
- `embedding` - 1536-dim vector from BGE model
- `ivfflat` index for fast similarity search (add after 1000+ chunks)

**Example Record:**
```json
{
  "id": "chunk-uuid",
  "document_id": "550e8400-e29b-41d4-a716-446655440000",
  "chunk_index": 0,
  "chunk_text": "Consumer preferences indicate...",
  "enriched_text": "## Market Analysis\n\nConsumer preferences indicate...",
  "embedding": [0.123, -0.456, 0.789, ...],
  "created_at": "2024-01-15T10:30:00Z"
}
```

---

## Relationships

```
documents (1) ────< (many) document_chunks
    │
    └─ ON DELETE CASCADE
```

When a document is deleted, all associated chunks are automatically deleted.

---

## Queries

### Insert Document with Chunks

```sql
-- Insert parent document
INSERT INTO documents (
    id, file_name, file_type, anonymized_title, anonymized_text, 
    total_chunks, jargons
) VALUES (
    gen_random_uuid(),
    'report.pdf',
    'pdf',
    'Market Research 2024',
    'Anonymized content...',
    3,
    '[{"jargon":"Acme","replacement":"Company"}]'::jsonb
) RETURNING id;

-- Insert chunks (use returned document_id)
INSERT INTO document_chunks (
    document_id, chunk_index, chunk_text, enriched_text, embedding
) VALUES 
    ('doc-id', 0, 'Text 1', 'Enriched 1', '[0.1,0.2,...]'::vector),
    ('doc-id', 1, 'Text 2', 'Enriched 2', '[0.3,0.4,...]'::vector),
    ('doc-id', 2, 'Text 3', 'Enriched 3', '[0.5,0.6,...]'::vector);
```

### Vector Similarity Search

```sql
-- Search by similarity with filters
WITH chunk_matches AS (
    SELECT 
        c.document_id,
        c.id as chunk_id,
        c.chunk_index,
        c.chunk_text,
        c.enriched_text,
        1 - (c.embedding <=> '[query_vector]'::vector) as similarity_score,
        ROW_NUMBER() OVER (
            PARTITION BY c.document_id 
            ORDER BY c.embedding <=> '[query_vector]'::vector
        ) as rank
    FROM document_chunks c
    JOIN documents d ON c.document_id = d.id
    WHERE 
        d.client_categories && ARRAY['FMCG']
        AND d.year_of_study = '2024'
    ORDER BY c.embedding <=> '[query_vector]'::vector
)
SELECT 
    d.id,
    d.file_name,
    d.anonymized_title,
    d.client_categories,
    cm.chunk_id,
    cm.chunk_text,
    cm.enriched_text,
    cm.similarity_score
FROM documents d
JOIN chunk_matches cm ON d.id = cm.document_id
WHERE cm.rank <= 3  -- Top 3 chunks per document
ORDER BY cm.similarity_score DESC
LIMIT 10;
```

**Operators:**
- `<->` - Euclidean distance
- `<=>` - Cosine distance (recommended for normalized vectors)
- `<#>` - Negative inner product

### Get Document with Chunks

```sql
SELECT 
    d.*,
    jsonb_agg(
        jsonb_build_object(
            'id', c.id,
            'chunk_index', c.chunk_index,
            'chunk_text', c.chunk_text,
            'enriched_text', c.enriched_text
        ) ORDER BY c.chunk_index
    ) as chunks
FROM documents d
LEFT JOIN document_chunks c ON d.id = c.document_id
WHERE d.id = 'doc-id'
GROUP BY d.id;
```

### Metadata Filtering

```sql
-- Search by categories (array overlap)
SELECT * FROM documents
WHERE client_categories && ARRAY['FMCG', 'Retail'];

-- Search by year
SELECT * FROM documents
WHERE year_of_study = '2024';

-- Search by region (case-insensitive)
SELECT * FROM documents
WHERE LOWER(study_region) LIKE '%united states%';

-- Multiple filters
SELECT * FROM documents
WHERE 
    client_categories && ARRAY['FMCG']
    AND study_types && ARRAY['Qualitative']
    AND year_of_study = '2024';
```

### Statistics

```sql
-- Total documents
SELECT COUNT(*) FROM documents;

-- Total chunks
SELECT COUNT(*) FROM document_chunks;

-- Chunks per document
SELECT 
    d.file_name,
    COUNT(c.id) as chunk_count
FROM documents d
LEFT JOIN document_chunks c ON d.id = c.document_id
GROUP BY d.id, d.file_name
ORDER BY chunk_count DESC;

-- Average chunks per document
SELECT AVG(total_chunks) FROM documents;

-- Documents by category
SELECT 
    UNNEST(client_categories) as category,
    COUNT(*) as doc_count
FROM documents
GROUP BY category
ORDER BY doc_count DESC;
```

---

## Indexes

### Current Indexes

```sql
-- Documents
CREATE INDEX idx_documents_client_categories ON documents USING GIN (client_categories);
CREATE INDEX idx_documents_study_types ON documents USING GIN (study_types);
CREATE INDEX idx_documents_year ON documents (year_of_study);
CREATE INDEX idx_documents_created_at ON documents (created_at DESC);

-- Chunks
CREATE INDEX idx_chunks_document_id ON document_chunks (document_id);
```

### Vector Index (Optional)

Add after 1000+ chunks for better performance:

```sql
-- IVFFlat (faster build, good for <1M vectors)
CREATE INDEX idx_chunks_embedding 
ON document_chunks 
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);

-- HNSW (slower build, better recall, good for >1M vectors)
CREATE INDEX idx_chunks_embedding 
ON document_chunks 
USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 64);
```

**When to add:**
- No index: <1K chunks (sequential scan is fast enough)
- IVFFlat: 1K - 1M chunks (good balance)
- HNSW: >1M chunks (best recall)

---

## Maintenance

### Update Timestamps

```sql
-- Auto-update updated_at on row changes
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_documents_updated_at 
BEFORE UPDATE ON documents
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();
```

### Vacuum and Analyze

```sql
-- Regular maintenance
VACUUM ANALYZE documents;
VACUUM ANALYZE document_chunks;

-- Full vacuum (requires table lock)
VACUUM FULL documents;
```

### Reindex Vectors

```sql
-- Rebuild vector index
REINDEX INDEX idx_chunks_embedding;
```

---

## Migrations

### Adding New Metadata Field

```sql
-- Add column
ALTER TABLE documents ADD COLUMN new_field TEXT;

-- Add to array field
UPDATE documents 
SET miscellaneous_tags = miscellaneous_tags || ARRAY['new_tag']
WHERE condition;

-- Create index if needed
CREATE INDEX idx_documents_new_field ON documents (new_field);
```

### Changing Embedding Dimensions

```sql
-- Drop old index
DROP INDEX IF EXISTS idx_chunks_embedding;

-- Alter column (requires recreation)
ALTER TABLE document_chunks ALTER COLUMN embedding TYPE vector(1024);

-- Recreate index
CREATE INDEX idx_chunks_embedding 
ON document_chunks 
USING ivfflat (embedding vector_cosine_ops);
```

---

## Backup and Restore

### Backup

```bash
# Full database
pg_dump -U quantum_user quantum > backup.sql

# Only schema
pg_dump -U quantum_user --schema-only quantum > schema.sql

# Only data
pg_dump -U quantum_user --data-only quantum > data.sql
```

### Restore

```bash
# Restore full backup
psql -U quantum_user quantum < backup.sql

# Restore to new database
createdb new_quantum
psql -U quantum_user new_quantum < backup.sql
```

---

## Performance Tips

1. **Use batch inserts** for chunks (executemany)
2. **Add vector index** after 1000+ chunks
3. **Normalize embeddings** before storage
4. **Use GIN indexes** for array columns
5. **Regular VACUUM ANALYZE** for statistics
6. **Connection pooling** (already implemented)
7. **Limit search results** to avoid scanning millions of rows
8. **Partition large tables** if >10M rows

