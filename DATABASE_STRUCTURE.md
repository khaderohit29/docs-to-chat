# Database Structure - Documents and Chunks

## Overview

The database uses **PostgreSQL with pgvector extension** for storing documents and their vector embeddings. The system consists of two main tables: `documents` and `document_chunks`, with a one-to-many relationship.

---

## Table: `documents`

The `documents` table stores document metadata, content, and classification information.

### Schema Structure

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | UUID | PRIMARY KEY | Unique identifier (auto-generated) |
| `created_at` | TIMESTAMP WITH TIME ZONE | NOT NULL | Record creation timestamp |
| `updated_at` | TIMESTAMP WITH TIME ZONE | NOT NULL | Last update timestamp |
| `file_name` | VARCHAR(500) | NOT NULL, INDEXED | Original filename |
| `file_type` | VARCHAR(50) | NULLABLE | File extension/type (e.g., "pdf", "docx") |
| `file_size` | BIGINT | NULLABLE | File size in bytes |
| `processing_method` | VARCHAR(50) | NULLABLE | Processing method used (image_based, text_based, hybrid) |
| `anonymized_title` | TEXT | NULLABLE | Anonymized document title |
| `year_of_study` | VARCHAR(10) | NULLABLE | Year the study was conducted |
| `study_region` | VARCHAR(100) | NULLABLE, INDEXED | Geographic region of the study |
| `status` | VARCHAR(50) | NOT NULL, INDEXED, DEFAULT: "uploaded" | Document status (uploaded, processing, processed, failed) |
| `client_categories` | TEXT[] | NOT NULL, DEFAULT: {} | Array of client category tags (GIN indexed) |
| `study_types` | TEXT[] | NOT NULL, DEFAULT: {} | Array of study type classifications (GIN indexed) |
| `research_methodologies` | TEXT[] | NOT NULL, DEFAULT: {} | Array of research methodologies used (GIN indexed) |
| `consumer_segments` | TEXT[] | NOT NULL, DEFAULT: {} | Array of consumer segment tags (GIN indexed) |
| `miscellaneous_tags` | TEXT[] | NOT NULL, DEFAULT: {} | Array of additional tags (GIN indexed) |
| `anonymized_text` | TEXT | NULLABLE | Full anonymized document text |
| `document_description` | TEXT | NULLABLE | Summary/description of the document |
| `jargons` | JSONB | NOT NULL, DEFAULT: {} | Key-value pairs of jargon terms and definitions |
| `total_chunks` | INTEGER | NOT NULL, DEFAULT: 0 | Count of chunks created from this document |

### Indexes

- **B-Tree Indexes:**
  - `idx_documents_created_at` on `created_at`
  - `idx_documents_status` on `status`
  - Index on `file_name`
  - Index on `study_region`

- **GIN Indexes (for array searches):**
  - `idx_documents_client_categories` on `client_categories`
  - `idx_documents_study_types` on `study_types`
  - `idx_documents_research_methodologies` on `research_methodologies`
  - `idx_documents_consumer_segments` on `consumer_segments`

### Example Document Record

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "created_at": "2024-01-15T10:30:00Z",
  "updated_at": "2024-01-15T10:35:00Z",
  "file_name": "consumer_research_study_2023.pdf",
  "file_type": "pdf",
  "file_size": 5242880,
  "processing_method": "image_based",
  "anonymized_title": "Q1 2023 Consumer Behavior Analysis",
  "year_of_study": "2023",
  "study_region": "North America",
  "status": "processed",
  "client_categories": ["FMCG", "Retail"],
  "study_types": ["Consumer Research Study", "Strategic Report"],
  "research_methodologies": ["Quantitative Survey", "Semiotic Analysis"],
  "consumer_segments": ["Gen Z", "Senior"],
  "miscellaneous_tags": ["Award-winning", "New Methodology"],
  "anonymized_text": "Full document text content here...",
  "document_description": "Comprehensive study of consumer behavior patterns...",
  "jargons": {
    "term1": "definition1",
    "term2": "definition2"
  },
  "total_chunks": 45
}
```

---

## Table: `document_chunks`

The `document_chunks` table stores individual text chunks extracted from documents, along with their vector embeddings for semantic search.

### Schema Structure

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | UUID | PRIMARY KEY | Unique identifier (auto-generated) |
| `created_at` | TIMESTAMP WITH TIME ZONE | NOT NULL | Record creation timestamp |
| `updated_at` | TIMESTAMP WITH TIME ZONE | NOT NULL | Last update timestamp |
| `document_id` | UUID | NOT NULL, FOREIGN KEY, INDEXED | Reference to parent document (CASCADE DELETE) |
| `chunk_index` | INTEGER | NOT NULL | Sequential chunk number (0-indexed) |
| `chunk_text` | TEXT | NOT NULL | Original chunk text content |
| `enriched_text` | TEXT | NOT NULL | Enhanced/enriched chunk text (with context) |
| `embedding` | VECTOR(1536) | NULLABLE | Vector embedding (Gemini text-embedding-004, 1536 dimensions) |

### Indexes

- **B-Tree Indexes:**
  - `idx_chunks_document_id` on `document_id`
  - `idx_chunks_document_chunk` on `(document_id, chunk_index)` - **UNIQUE constraint** (ensures one chunk per index per document)

- **IVFFlat Index (for vector similarity search):**
  - `idx_chunks_embedding` on `embedding` using `ivfflat` with:
    - `lists`: 100
    - `ops`: `vector_cosine_ops` (cosine similarity)

### Example Chunk Record

```json
{
  "id": "660e8400-e29b-41d4-a716-446655440001",
  "created_at": "2024-01-15T10:35:00Z",
  "updated_at": "2024-01-15T10:35:00Z",
  "document_id": "550e8400-e29b-41d4-a716-446655440000",
  "chunk_index": 0,
  "chunk_text": "This is the first chunk of text from the document...",
  "enriched_text": "Context: Q1 2023 Consumer Behavior Analysis. This is the first chunk of text from the document with additional context...",
  "embedding": [0.023, -0.045, 0.012, ..., 0.089]  // 1536 float values
}
```

---

## Relationships

### Document → DocumentChunk (One-to-Many)

- **Relationship Type:** One-to-Many
- **Foreign Key:** `document_chunks.document_id` → `documents.id`
- **Cascade Behavior:** CASCADE DELETE - deleting a document automatically deletes all its chunks
- **Loading Strategy:** Eager loading (`selectin`) - chunks are loaded when document is accessed
- **Back Reference:** Each `DocumentChunk` has a `document` relationship back to its parent `Document`

### Relationship Diagram

```
┌─────────────────────┐
│     documents       │
│─────────────────────│
│ id (PK)             │
│ file_name           │
│ status              │
│ ...                 │
└──────────┬──────────┘
           │
           │ 1:N
           │
           ▼
┌─────────────────────┐
│  document_chunks     │
│─────────────────────│
│ id (PK)             │
│ document_id (FK)    │──┐
│ chunk_index         │  │
│ chunk_text          │  │
│ enriched_text       │  │
│ embedding           │  │
└─────────────────────┘  │
                         │
                         └── references documents.id
```

---

## Database Design Patterns

### 1. Base Model Inheritance
All models inherit from `BaseModel` which provides:
- **UUID Primary Key:** Auto-generated UUIDs using `gen_random_uuid()`
- **Timestamps:** Automatic `created_at` and `updated_at` tracking

### 2. Array Fields
Multiple metadata fields use PostgreSQL arrays (`TEXT[]`) for multi-select values:
- Allows storing multiple values in a single column
- Indexed with GIN indexes for efficient array searches
- Defaults to empty array `{}` if no values provided

### 3. Vector Embeddings
- **Vector Type:** pgvector `VECTOR(1536)` for Gemini embeddings
- **Index Type:** IVFFlat with 100 lists for approximate nearest neighbor search
- **Similarity Metric:** Cosine similarity (`vector_cosine_ops`)
- **Nullable:** Embeddings can be NULL (chunks may be created before embedding generation)

### 4. JSONB for Flexible Data
- `jargons` field uses JSONB for storing key-value pairs
- Allows flexible schema without table migrations
- Efficient JSON operations and indexing in PostgreSQL

### 5. Unique Constraints
- `(document_id, chunk_index)` combination is unique - ensures each chunk has a unique position within a document

---

## Query Examples

### Get Document with All Chunks
```sql
SELECT d.*, 
       json_agg(
         json_build_object(
           'id', c.id,
           'chunk_index', c.chunk_index,
           'chunk_text', c.chunk_text,
           'embedding', c.embedding
         )
       ) as chunks
FROM documents d
LEFT JOIN document_chunks c ON d.id = c.document_id
WHERE d.id = '550e8400-e29b-41d4-a716-446655440000'
GROUP BY d.id;
```

### Vector Similarity Search
```sql
SELECT c.*, d.file_name,
       1 - (c.embedding <=> query_embedding) as similarity
FROM document_chunks c
JOIN documents d ON c.document_id = d.id
WHERE c.embedding IS NOT NULL
ORDER BY c.embedding <=> query_embedding
LIMIT 10;
```

### Search by Array Fields
```sql
SELECT * FROM documents
WHERE 'FMCG' = ANY(client_categories)
  AND 'Gen Z' = ANY(consumer_segments)
  AND status = 'processed';
```

---

## Key Features

1. **Vector Search:** Fast semantic search using pgvector with IVFFlat indexing
2. **Array Queries:** Efficient filtering on multi-select metadata fields using GIN indexes
3. **Cascade Deletes:** Automatic cleanup of chunks when documents are deleted
4. **Flexible Metadata:** JSONB storage for jargon terms, arrays for categories
5. **Audit Trail:** Automatic timestamp tracking for all records
6. **Unique Chunks:** Prevents duplicate chunk indices per document


















