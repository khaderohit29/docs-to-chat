# API Documentation

## Base URL

Development: `http://localhost:8000`

## Endpoints

### Health Check

**GET** `/health`

Returns API health status.

**Response:**
```json
{
  "status": "ok",
  "version": "3.0.0"
}
```

---

### Extract Metadata

**POST** `/extract-metadata`

Extracts metadata from uploaded document.

**Request:**
- Content-Type: `multipart/form-data`
- Body: `file` (File)

**Response:**
```json
{
  "filename": "document.pdf",
  "file_type": "pdf",
  "processing_method": "image_based",
  "use_gemini": true,
  "pages": [
    {
      "page_number": 1,
      "description": "Page content..."
    }
  ],
  "combined_text": "",
  "metadata": {
    "title": "Market Research Report",
    "region": "United States",
    "year": "2024",
    "company_name": "Acme Corp",
    "company_category": "FMCG"
  },
  "errors": []
}
```

**Processing Methods:**
- `image_based` - PDF, PPTX (Gemini Vision)
- `text_based` - DOCX, XLSX, TXT (Docling + Gemini)

---

### Generate Description

**POST** `/generate-description`

Generates comprehensive document description.

**Request:**
- Content-Type: `multipart/form-data`
- Body: `file` (File)

**Response:**
```json
{
  "description": "This document is a comprehensive market research report...",
  "success": true,
  "file_type": "pdf",
  "processing_method": "image_based",
  "use_gemini": true,
  "warnings": []
}
```

**Error Response:**
```json
{
  "detail": "Description generation failed: [error message]"
}
```

---

### Anonymize Content

**POST** `/anonymize`

Anonymizes document content with PII removal and jargon replacement.

**Request:**
```json
{
  "content": "John Smith from Acme Corp said...",
  "client_category": "Technology Company",
  "jargons": [
    {
      "jargon": "Acme",
      "replacement": "TechCorp"
    }
  ],
  "document_description": "Market research report..."
}
```

**Response:**
```json
{
  "anonymized_content": "## Executive Summary\n\nA Senior Executive from Technology Company stated...",
  "success": true,
  "errors": []
}
```

**Anonymization Steps:**
1. Regex-based jargon replacement (case-insensitive)
2. LLM-based PII removal (names, emails, phones)
3. Content restructuring (markdown headings)
4. Company name replacement

---

### Submit Document

**POST** `/submit-document`

Stores complete document with chunks and embeddings.

**Request:**
```json
{
  "file_name": "report.pdf",
  "file_type": "pdf",
  "file_size": 1024000,
  "processing_method": "image_based",
  "anonymized_title": "Market Research 2024",
  "year_of_study": "2024",
  "study_region": "United States",
  "status": "completed",
  "client_categories": ["FMCG", "Retail"],
  "study_types": ["Qualitative"],
  "research_methodologies": ["Interviews"],
  "consumer_segments": ["Adults 25-45"],
  "miscellaneous_tags": ["Brand Study"],
  "anonymized_text": "## Executive Summary...",
  "document_description": "This document...",
  "jargons": [
    {
      "jargon": "Acme",
      "replacement": "Company"
    }
  ]
}
```

**Response:**
```json
{
  "success": true,
  "document_id": "550e8400-e29b-41d4-a716-446655440000",
  "message": "Document stored successfully with ID: ...",
  "errors": []
}
```

**Backend Processing:**
1. Chunks text using HybridChunker
2. Generates embeddings for chunks (batch)
3. Stores document in `documents` table
4. Stores chunks in `document_chunks` table
5. Returns document ID

---

### Search Documents

**POST** `/search-documents`

Searches documents using vector similarity.

**Request:**
```json
{
  "query": "What are the consumer preferences?",
  "limit": 10,
  "client_categories": ["FMCG"],
  "study_types": ["Qualitative"],
  "year_of_study": "2024"
}
```

**Response:**
```json
{
  "success": true,
  "total": 3,
  "ai_response": "Based on the research, consumers prefer...",
  "results": [
    {
      "id": "doc-id",
      "file_name": "report.pdf",
      "anonymized_title": "Market Research 2024",
      "client_categories": ["FMCG"],
      "study_types": ["Qualitative"],
      "year_of_study": "2024",
      "study_region": "United States",
      "similarity_score": 0.87,
      "snippet": "Consumer preferences show...",
      "created_at": "2024-01-15T10:30:00Z",
      "total_chunks": 15,
      "matching_chunks": [
        {
          "id": "chunk-id",
          "document_id": "doc-id",
          "chunk_index": 3,
          "chunk_text": "Original text...",
          "enriched_text": "Context + original text...",
          "similarity_score": 0.87
        }
      ]
    }
  ],
  "errors": []
}
```

**Search Algorithm:**
1. Generate query embedding
2. Calculate cosine similarity with chunks
3. Filter by metadata (optional)
4. Group by document, top 3 chunks per doc
5. Generate RAG response from top chunks
6. Return results + AI answer

---

## Data Models

### Metadata
```typescript
{
  title: string | null
  region: string | null
  year: string | null
  company_name: string | null
  company_category: string | null
}
```

### FileType
```typescript
enum FileType {
  PDF = "pdf"
  PPTX = "pptx"
  DOCX = "docx"
  XLSX = "xlsx"
  TXT = "txt"
}
```

### ProcessingMethod
```typescript
enum ProcessingMethod {
  IMAGE_BASED = "image_based"  // PDF, PPTX
  TEXT_BASED = "text_based"    // DOCX, XLSX, TXT
}
```

### JargonReplacement
```typescript
{
  jargon: string        // Original term
  replacement: string   // Replacement term
}
```

---

## Error Handling

### HTTP Status Codes

- `200` - Success
- `400` - Bad Request (invalid input)
- `415` - Unsupported Media Type (invalid file type)
- `500` - Internal Server Error

### Error Response Format
```json
{
  "detail": "Error message"
}
```

---

## Services

### DocumentService

Unified service routing documents by type.

**Methods:**
- `detect_file_type(filename)` - Returns FileType from extension
- `get_processing_method(file_type)` - Returns ProcessingMethod
- `should_use_gemini_by_default(file_type)` - True for image-based
- `extract_metadata_from_document(data, filename)` - Routes to processor
- `generate_document_description(data, filename)` - Routes to processor

### GeminiService

AI operations using Google Gemini.

**Methods:**
- `extract_metadata_from_text(text)` - Structured metadata from text
- `extract_metadata_with_gemini(images, paths)` - Metadata from images
- `anonymize_content(content, category, jargons, desc)` - Anonymize + restructure
- `analyze_single_page(image_path, page_num)` - OCR + analysis per page
- `summarize_document_from_images(image_paths)` - Document description
- `generate_rag_response(query, chunks, max)` - AI answer from context

**Configuration:**
- Model: `gemini-2.5-flash`
- Temperature: 0.1-0.3 (factual)
- JSON mode for structured output
- Retry logic for failures

### EmbeddingService

Vector embeddings using BGE model.

**Methods:**
- `generate_embedding(text)` - Single embedding (1536-dim)
- `generate_embeddings_batch(texts)` - Batch embeddings
- `compute_similarity(emb1, emb2)` - Cosine similarity

**Model:**
- BAAI/bge-base-en-v1.5
- 1536 dimensions
- L2 normalized

### ChunkingService

Document chunking with Docling.

**Methods:**
- `chunk_text(text, metadata)` - Chunk text into segments
- `chunk_document_from_file(path, metadata)` - Chunk file

**Strategy:**
- HybridChunker with 2048 max tokens
- Context enrichment
- Merges chunks <50 tokens
- Structure-aware (headings, paragraphs)

### DocumentStoreService

Database operations for documents.

**Methods:**
- `store_document(request, pool)` - Store with chunks + embeddings
- `search_documents(request, pool)` - Vector search with filters
- `get_document(doc_id, pool)` - Retrieve by ID

---

## Environment Variables

```bash
# Required
GOOGLE_API_KEY=your_gemini_api_key

# Optional
DATABASE_URL=postgresql://user:pass@localhost:5432/quantum
CORS_ORIGINS=http://localhost:3000
PORT=8000
GEMINI_MODEL=gemini-2.5-flash
EMBEDDING_MODEL=BAAI/bge-base-en-v1.5
```

---

## Rate Limits

Gemini API has rate limits:
- 15 RPM (requests per minute)
- 1M TPM (tokens per minute)
- 1500 RPD (requests per day)

The API implements retry logic for temporary failures.

