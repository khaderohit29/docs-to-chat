# Quantum Query Engine Documentation

## Overview

The Quantum Query Engine is a powerful, intelligent search system that combines metadata filtering with vector-based semantic search.

## Features

### 1. **Metadata Filtering**

Filter search results by:
- **Year Range**: Filter by year_of_study (from/to)
- **Study Region**: Geographic region (e.g., India, USA, Europe)
- **Client Categories**: FMCG, Automotive, Hospitality, NGO, Technology, Finance, Healthcare, Retail, Energy, Telecom
- **Study Types**: Innovation Study, Consumer Research Study, Strategic Report
- **Research Methodologies**: Semiotic Analysis, IDIs, Quantitative Survey
- **Consumer Segments**: Senior, Gen Z, HB (high-builder)
- **Miscellaneous Tags**: Award-winning, Exploratory Study, New Methodology

### 2. **Vector Search (RAG Pipeline)**

The system uses semantic search to find relevant content:

- **Use case**: Content-based questions, semantic search
- **Examples**:
  - "What are the key findings about consumer behavior in Gen Z?"
  - "Tell me about innovation studies in the automotive sector"
  - "What methodologies were used in FMCG research?"
- **Process**:
  1. Generates query embedding
  2. Performs cosine similarity search on document chunks
  3. Applies metadata filters
  4. Synthesizes AI response using LLM + context
  5. Returns top results with similarity scores

### 3. **LlamaIndex-Style Custom Query Engine**

Inspired by [LlamaIndex custom query engines](https://developers.llamaindex.ai/python/examples/query_engine/custom_query_engine/), our implementation features:

- **CustomQueryEngine pattern**: Modular, extensible query execution
- **Response synthesis**: Natural language generation from results
- **Metadata filtering**: Integrated filtering at the database level
- **Structured outputs**: Type-safe response models

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      User Query + Filters                    │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
           ┌───────────────────────┐
           │   RouterQueryEngine   │
           └───────────┬───────────┘
                       │
                       ▼
           ┌─────────────────────┐
           │  VectorQueryEngine  │
           │  - Generate embed   │
           │  - Cosine search    │
           │  - Apply filters    │
           │  - Synthesize resp  │
           └──────────┬──────────┘
                      │
                      ▼
           ┌───────────────────────┐
           │   Formatted Response   │
           │  + AI-generated text   │
           └───────────────────────┘
```

## Component Details

### Frontend Components

#### `MetadataFilters.jsx`
- Filter UI component with popover
- Checkboxes for multi-select fields
- Text inputs for year range and region
- Fetches metadata options from API
- Tracks active filter count

#### `ActiveFilters.jsx`
- Displays active filters as badges
- Allows removal of individual filters
- Shows filter type and value

#### `ChatPane.jsx`
- Integrates filter component
- Passes filters to search API
- Manages filter state

#### `Composer.jsx`
- Enhanced with `extraContent` prop
- Displays filters above input box

### Backend Services

#### `query_engine_service.py`

##### `MetadataFilterBuilder`
- Converts filter dict to SQL WHERE clause
- Handles year ranges, regions, array overlaps
- Parameterized queries for SQL injection protection

##### `VectorQueryEngine` (CustomQueryEngine)
- LlamaIndex-style custom query engine
- Embedding generation + cosine similarity
- Metadata filtering at query time
- Context-aware response synthesis
- Returns structured results with metadata

##### `RouterQueryEngine`
- Orchestrates query execution
- Initializes vector engine
- Error handling and timeouts

### API Endpoints

#### `POST /search-documents`
```json
{
  "query": "What are the key findings about consumer behavior in FMCG studies?",
  "limit": 10,
  "filters": {
    "year_from": "2015",
    "year_to": "2018",
    "study_region": "India",
    "client_categories": ["FMCG", "Retail"],
    "study_types": ["Consumer Research Study"]
  }
}
```

**Response**:
```json
{
  "success": true,
  "results": [...],
  "total": 42,
  "ai_response": "Found 42 research documents...",
  "errors": []
}
```

#### `GET /api/metadata/options`
Returns metadata options for filter UI:
```json
{
  "client_categories": ["FMCG", "Automotive", ...],
  "study_types": ["Innovation Study", ...],
  "research_methodologies": ["Semiotic Analysis", ...],
  "consumer_segments": ["Senior", "Gen Z", ...],
  "miscellaneous_tags": ["Award-winning", ...],
  "study_regions": ["India", "USA", ...]
}
```

## Database Schema

### Metadata Filter Fields

From `documents` table:
- `year_of_study` VARCHAR(10)
- `study_region` VARCHAR(100)
- `client_categories` TEXT[]
- `study_types` TEXT[]
- `research_methodologies` TEXT[]
- `consumer_segments` TEXT[]
- `miscellaneous_tags` TEXT[]

### Indexes

```sql
-- Array overlap indexes for fast filtering
CREATE INDEX documents_client_categories_idx ON documents USING GIN (client_categories);
CREATE INDEX documents_study_types_idx ON documents USING GIN (study_types);
CREATE INDEX documents_research_methodologies_idx ON documents USING GIN (research_methodologies);
CREATE INDEX documents_consumer_segments_idx ON documents USING GIN (consumer_segments);

-- Vector similarity index
CREATE INDEX chunks_embedding_idx ON document_chunks 
USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
```

## Usage Examples

### Example 1: Vector Search with Filters

**Query**: "What are the key insights about Gen Z consumer behavior?"

**Filters**:
- Consumer Segments: [Gen Z]
- Client Categories: [FMCG, Retail]
- Year: 2020-2023

**Result**: Returns top 10 similar chunks from documents matching filters, with AI-synthesized response.

### Example 2: Complex Query with Filters

**Query**: "What are the key insights about Gen Z consumer behavior in FMCG studies?"

**Filters**:
- Consumer Segments: [Gen Z]
- Client Categories: [FMCG]
- Year: 2020-2023

**Result**: Returns top similar chunks from documents matching filters, with AI-synthesized response.

## Performance Optimizations

1. **Database Indexes**: GIN indexes on array fields, IVFFlat on vectors
2. **Connection Pooling**: AsyncConnectionPool for high concurrency
3. **Timeouts**: 30s for queries, 20s for AI generation
4. **Parameterized Queries**: Prevents SQL injection, enables query plan caching for metadata filters
5. **Limit Results**: Top 10 for vector search, 50 for listings
6. **Async/Await**: Non-blocking I/O throughout

## Error Handling

- Timeout errors return user-friendly messages
- Vector search failures fall back to error responses
- All errors are captured and returned in `errors` field

## Future Enhancements

1. **Query Caching**: Cache frequent queries for faster responses
2. **Relevance Feedback**: Learn from user interactions
3. **Hybrid Search**: Combine BM25 + vector search
4. **Query Expansion**: Automatic query refinement
5. **Multi-modal Search**: Support image/chart queries
6. **Streaming Responses**: Stream AI generation in real-time

## References

- [LlamaIndex Custom Query Engine](https://developers.llamaindex.ai/python/examples/query_engine/custom_query_engine/)
- [LlamaIndex Query Engine Guide](https://developers.llamaindex.ai/python/framework/module_guides/deploying/query_engine/)
- [LlamaIndex Router Query Engine](https://developers.llamaindex.ai/python/examples/workflow/router_query_engine/)

## Configuration

### Environment Variables

```bash
# OpenAI for embeddings and LLM
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4-turbo-preview

# Database
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=quantum
POSTGRES_USER=postgres
POSTGRES_PASSWORD=...
```

### Required Packages

```python
# api/pyproject.toml dependencies
llama-index-core
llama-index-llms-openai
llama-index-embeddings-openai
psycopg2-binary
openai
```

## Troubleshooting

### Issue: Filters not working
**Solution**: Check that GIN indexes are created on array fields

### Issue: Slow vector search
**Solution**: Ensure IVFFlat index exists on embedding column


### Issue: AI responses are generic
**Solution**: Increase top_k for more context chunks

## Support

For questions or issues, contact the development team or check the main README.

