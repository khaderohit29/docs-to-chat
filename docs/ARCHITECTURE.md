# System Architecture

## Overview

Quantum follows a three-tier architecture with a React frontend, FastAPI backend, and PostgreSQL database with vector search capabilities.

```
┌─────────────────┐
│   Next.js App   │  ← User Interface
└────────┬────────┘
         │ HTTP/REST
┌────────▼────────┐
│   FastAPI API   │  ← Business Logic
└────────┬────────┘
         │ SQL
┌────────▼────────┐
│   PostgreSQL    │  ← Data Storage + Vector Search
│   + pgvector     │
└─────────────────┘
```

## Components

### Frontend Layer

**Technology**: Next.js 15, React 19, TypeScript, TailwindCSS

**Routes:**
- `/` - Landing page with feature cards
- `/ingest` - Multi-step document ingestion workflow
- `/chat` - AI-powered chat interface

**Key Features:**
- Server-side rendering with client interactivity
- TanStack Query for API state management
- shadcn/ui component library
- Responsive design with mobile support

### Backend Layer

**Technology**: FastAPI, Python 3.11+

**Core Services:**

1. **DocumentService** - Routes document processing by file type
   - Detects file type and processing method
   - Coordinates image-based vs text-based processing

2. **ImageDocumentService** - Handles PDF/PPTX
   - Converts pages to images
   - Uses Gemini Vision for analysis
   - Extracts metadata and descriptions

3. **DoclingService** - Handles DOCX/XLSX/TXT
   - Extracts text using Docling library
   - Sends text to Gemini for metadata
   - Generates descriptions from text

4. **GeminiService** - AI operations
   - Metadata extraction with structured output
   - Content anonymization
   - Document description generation
   - RAG response generation

5. **ChunkingService** - Text segmentation
   - Uses Docling's HybridChunker
   - Context-aware chunking
   - Token-based optimization
   - Merges small chunks (<50 tokens)

6. **EmbeddingService** - Vector generation
   - BGE-base-en-v1.5 model
   - 1536-dimensional embeddings
   - Batch processing support
   - Normalized vectors for cosine similarity

7. **DocumentStoreService** - Database operations
   - Stores documents with chunks
   - Vector similarity search
   - Metadata filtering
   - Transaction management

### Database Layer

**Technology**: PostgreSQL 16+ with pgvector extension

**Schema:**
- `documents` - Parent document records with metadata
- `document_chunks` - Text chunks with vector embeddings

**Key Features:**
- Vector similarity search using cosine distance (`<=>`)
- JSONB for flexible metadata
- Array columns for multi-select fields
- Indexed queries for performance

## Data Flow

### Document Ingestion Flow

```
1. File Upload
   └→ Frontend uploads file to /extract-metadata

2. Metadata Extraction
   └→ Backend detects file type (PDF/DOCX/etc)
   └→ Routes to appropriate service
   └→ Gemini extracts metadata (title, year, region, category)
   └→ Returns metadata to frontend

3. User Review & Input
   └→ User reviews/edits metadata
   └→ User provides jargon mappings
   └→ Frontend calls /generate-description

4. Description Generation
   └→ Backend analyzes full document
   └→ Gemini generates 2-3 paragraph description
   └→ Returns description to frontend

5. Anonymization
   └→ Frontend calls /anonymize with description & jargons
   └→ Backend applies regex jargon replacement
   └→ Gemini anonymizes PII and restructures content
   └→ Returns anonymized text

6. Document Submission
   └→ Frontend calls /submit-document with all data
   └→ Backend chunks anonymized text (HybridChunker)
   └→ Generates embeddings for chunks (batch)
   └→ Stores document + chunks in PostgreSQL
   └→ Returns success with document ID
```

### Chat/Search Flow

```
1. User Query
   └→ Frontend sends query to /search-documents

2. Vector Search
   └→ Backend generates query embedding
   └→ Searches document_chunks using cosine similarity
   └→ Filters by metadata (optional)
   └→ Returns top matching documents + chunks

3. RAG Response
   └→ Backend prepares context from top chunks
   └→ Sends query + context to Gemini
   └→ Gemini generates natural language answer
   └→ Returns answer + source documents to frontend

4. Display
   └→ Frontend shows AI response
   └→ Displays matching documents with snippets
   └→ User can continue conversation
```

## Processing Methods

### Image-Based Processing (PDF, PPTX)

```
File → Convert to Images → Gemini Vision → Metadata + Description
```

- Converts each page to PNG (200 DPI, max 1600px)
- Sends images to Gemini Flash Vision
- Extracts text, metadata, and descriptions
- Supports charts, diagrams, tables

### Text-Based Processing (DOCX, XLSX, TXT)

```
File → Docling Extraction → Text → Gemini → Metadata + Description
```

- Docling extracts structured text
- Preserves formatting and structure
- Sends text to Gemini for metadata
- Faster than image processing

## AI Integration

### Gemini AI Capabilities

**Model**: `gemini-2.5-flash`

**Use Cases:**
1. **Structured Metadata Extraction** - JSON schema validation
2. **Vision Analysis** - OCR, chart interpretation, layout understanding
3. **Content Anonymization** - PII removal with context preservation
4. **RAG Responses** - Conversational answers from document context

**Configuration:**
- Low temperature (0.1-0.3) for factual tasks
- JSON response mode for structured output
- Retry logic for API failures
- Token limits: 1500-8192 depending on task

## Vector Search

### Embedding Model

**Model**: BAAI/bge-base-en-v1.5
- **Dimensions**: 1536
- **Type**: Bi-encoder for dense retrieval
- **Normalization**: L2 normalized for cosine similarity

### Chunking Strategy

**Docling HybridChunker:**
- Max 2048 tokens per chunk
- Structure-aware (respects headings, paragraphs)
- Context enrichment (adds surrounding context to chunks)
- Merges chunks <50 tokens with neighbors

### Search Algorithm

1. Generate query embedding (1536-dim vector)
2. Calculate cosine similarity with all chunks
3. Return top-k chunks per document
4. Group by parent document
5. Apply metadata filters
6. Sort by similarity score

**SQL Query Pattern:**
```sql
SELECT * FROM document_chunks
ORDER BY embedding <=> [query_vector]
LIMIT k
```

## Security & Privacy

### Anonymization

- **PII Removal**: Names, emails, phone numbers
- **Company Anonymization**: Generic placeholders
- **Jargon Replacement**: Case-insensitive regex
- **Context Preservation**: Maintains document meaning

### Data Storage

- Anonymized text stored in database
- Original files not persisted
- User-controlled jargon mappings stored as JSONB

### API Security

- CORS configuration for allowed origins
- No authentication (add as needed)
- Input validation with Pydantic
- SQL injection prevention via parameterized queries

## Performance Considerations

### Optimization Strategies

1. **Connection Pooling** - AsyncConnectionPool with 2-10 connections
2. **Batch Embedding** - Process multiple chunks together
3. **Lazy Model Loading** - Load embeddings on first use
4. **Vector Index** - pgvector IVFFlat index for large datasets
5. **Chunk Caching** - Reuse embeddings when possible

### Scalability

**Current Design** - Single server, suitable for <10k documents

**Scaling Options:**
- Add pgvector index (IVFFlat/HNSW)
- Separate embedding service
- Redis caching layer
- Horizontal API scaling with load balancer
- Background job queue for ingestion

## Error Handling

### Frontend

- TanStack Query retry logic
- User-friendly error messages
- Activity log for operations
- Graceful degradation

### Backend

- Pydantic validation errors
- Try-catch with logging
- Fallback mechanisms (simple chunking)
- Partial success handling

### Database

- Transaction rollback on failure
- Connection retry logic (3 attempts)
- Idle connection cleanup
- Connection lifecycle management

