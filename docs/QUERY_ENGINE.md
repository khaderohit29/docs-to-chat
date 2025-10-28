# Quantum Query Engine Documentation

## Overview

The Quantum Query Engine is a powerful, intelligent search system that combines metadata filtering with automatic query routing between vector search and SQL-based statistical queries.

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

### 2. **Intelligent Query Routing**

The system automatically detects query intent and routes to the appropriate engine:

#### Vector Search (RAG Pipeline)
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

#### SQL Queries (Statistics & Counts)
- **Use case**: Statistical questions, counts, aggregations
- **Examples**:
  - "How many research studies were done between 2015-2018 in India?"
  - "Count the number of FMCG studies in our database"
  - "Show me the total studies by year"
  - "List all documents from the healthcare sector"
- **Process**:
  1. Detects statistical keywords (how many, count, total, etc.)
  2. Builds SQL query with metadata filters
  3. Executes aggregation/counting queries
  4. Formats results into natural language response
  5. Returns breakdowns by year, category, type, etc.

### 3. **LlamaIndex-Style Custom Query Engine**

Inspired by [LlamaIndex custom query engines](https://developers.llamaindex.ai/python/examples/query_engine/custom_query_engine/), our implementation features:

- **CustomQueryEngine pattern**: Modular, extensible query execution
- **Router pattern**: Intelligent routing between query types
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
           │  (Query Classifier)    │
           └───────────┬───────────┘
                       │
           ┌───────────┴───────────┐
           │                       │
           ▼                       ▼
┌─────────────────────┐  ┌─────────────────────┐
│  VectorQueryEngine  │  │   SQLQueryEngine     │
│  - Generate embed   │  │  - Build WHERE       │
│  - Cosine search    │  │  - Execute query     │
│  - Apply filters    │  │  - Aggregate data    │
│  - Synthesize resp  │  │  - Format response   │
└──────────┬──────────┘  └──────────┬──────────┘
           │                        │
           └────────────┬───────────┘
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

##### `QueryClassifier`
- Analyzes query text for keywords
- Classifies as 'sql' or 'vector'
- Detects statistical intent

##### `MetadataFilterBuilder`
- Converts filter dict to SQL WHERE clause
- Handles year ranges, regions, array overlaps
- Parameterized queries for SQL injection protection

##### `SQLQueryEngine`
- Executes statistical queries
- Supports counting, listing, aggregating
- Provides breakdowns by year, category, type
- Natural language response formatting

##### `VectorQueryEngine` (CustomQueryEngine)
- LlamaIndex-style custom query engine
- Embedding generation + cosine similarity
- Metadata filtering at query time
- Context-aware response synthesis
- Returns structured results with metadata

##### `RouterQueryEngine`
- Orchestrates query routing
- Initializes both engines
- Formats final response
- Error handling and timeouts

### API Endpoints

#### `POST /search-documents`
```json
{
  "query": "How many FMCG studies in India?",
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

### Example 2: Statistical Query

**Query**: "How many research studies were conducted in India between 2015-2018?"

**Filters**:
- Study Region: India
- Year: 2015-2018

**Result**:
```
Found 42 research documents matching your criteria.

Breakdown by year:
  - 2015: 8 documents
  - 2016: 12 documents
  - 2017: 14 documents
  - 2018: 8 documents

Breakdown by client category:
  - FMCG: 18 documents
  - Automotive: 12 documents
  - Healthcare: 8 documents
  - Technology: 4 documents

Filters applied: years 2015 to 2018, region: India
```

### Example 3: Complex Query

**Query**: "List all award-winning innovation studies using Semiotic Analysis"

**Filters**:
- Study Types: [Innovation Study]
- Research Methodologies: [Semiotic Analysis]
- Miscellaneous Tags: [Award-winning]

**Result**: SQL query returns list of matching documents with metadata.

## Query Classification Logic

The system uses regex patterns to detect query intent:

### SQL Keywords
- `\bhow many\b`
- `\bcount\b`
- `\bnumber of\b`
- `\btotal\b`
- `\bstatistics\b`
- `\blist all\b`
- `\bshow all\b`
- `\baverage\b`, `\bmean\b`, `\bsum\b`, `\bmin\b`, `\bmax\b`

If any pattern matches → SQL query
Otherwise → Vector search

## Performance Optimizations

1. **Database Indexes**: GIN indexes on array fields, IVFFlat on vectors
2. **Connection Pooling**: AsyncConnectionPool for high concurrency
3. **Timeouts**: 30s for queries, 20s for AI generation
4. **Parameterized Queries**: Prevents SQL injection, enables query plan caching
5. **Limit Results**: Top 10 for vector search, 50 for listings
6. **Async/Await**: Non-blocking I/O throughout

## Error Handling

- Timeout errors return user-friendly messages
- SQL errors are logged and return empty results
- Vector search failures fall back to error responses
- All errors are captured and returned in `errors` field

## Future Enhancements

1. **Query Caching**: Cache frequent queries for faster responses
2. **Relevance Feedback**: Learn from user interactions
3. **Hybrid Search**: Combine BM25 + vector search
4. **Advanced Aggregations**: More complex SQL analytics
5. **Query Expansion**: Automatic query refinement
6. **Multi-modal Search**: Support image/chart queries
7. **Streaming Responses**: Stream AI generation in real-time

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

### Issue: SQL queries timing out
**Solution**: Add indexes on frequently filtered columns

### Issue: AI responses are generic
**Solution**: Increase top_k for more context chunks

## Support

For questions or issues, contact the development team or check the main README.

