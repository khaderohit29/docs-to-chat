# Quantum Knowledge Hub - Technical Documentation

## Table of Contents

1. [Project Overview](#project-overview)
2. [Architecture](#architecture)
3. [Frontend Setup](#frontend-setup)
4. [Backend Setup](#backend-setup)
5. [Database & ORM](#database--orm)
6. [Authentication](#authentication)
7. [Styling & UI Components](#styling--ui-components)
8. [Frontend-Backend Integration](#frontend-backend-integration)
9. [Core Services](#core-services)
10. [API Endpoints](#api-endpoints)
11. [Development Setup](#development-setup)

---

## Project Overview

**Quantum Knowledge Hub** is a full-stack document processing and knowledge management system that enables users to:

- **Ingest Documents**: Upload and process various document formats (PDF, PPTX, DOCX, XLSX, TXT)
- **Intelligent Search**: Query documents using natural language with AI-powered RAG (Retrieval-Augmented Generation)
- **Document Management**: Organize, filter, and manage uploaded documents with rich metadata
- **User Management**: Admin capabilities for user administration and role management
- **Conversational Interface**: Chat with documents using context-aware AI responses

### Technology Stack Summary

- **Frontend**: Next.js 15.5.4, React 19.1.0, TypeScript 5
- **Backend**: FastAPI 0.118+, Python 3.13+
- **Database**: Neon Serverless PostgreSQL with pgvector extension
- **ORM**: SQLAlchemy 2.0+ (async)
- **Authentication**: Better Auth 1.3.34
- **AI/ML**: Google Gemini 2.5 Flash (for content generation), Gemini Embeddings (for vector search)
- **Styling**: Tailwind CSS 4, shadcn/ui components
- **State Management**: TanStack Query (React Query) 5.90.2

---

## Architecture

### System Architecture

```plaintext
┌─────────────────────────────────────────────────────────────┐
│                    Frontend (Next.js)                        │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   App Router  │  │  Components  │  │  API Routes  │      │
│  │   (React 19)  │  │  (shadcn/ui) │  │  (Next.js)   │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│         │                  │                  │              │
│         └──────────────────┼──────────────────┘              │
│                            │                                 │
│         ┌───────────────────▼───────────────────┐            │
│         │    Better Auth (JWT Authentication)   │            │
│         └───────────────────┬───────────────────┘            │
└─────────────────────────────┼───────────────────────────────┘
                              │
                              │ HTTPS + Bearer Token
                              │
┌─────────────────────────────▼───────────────────────────────┐
│                  Backend (FastAPI)                           │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │   API Routes  │  │   Services    │  │ Repositories  │     │
│  │  (FastAPI)    │  │  (Business)   │  │  (Data Access)│     │
│  └──────────────┘  └──────────────┘  └──────────────┘     │
│         │                  │                  │              │
│         └──────────────────┼──────────────────┘              │
│                            │                                 │
│         ┌───────────────────▼───────────────────┐            │
│         │   SQLAlchemy ORM (Async) + pgvector   │            │
│         └───────────────────┬───────────────────┘            │
└─────────────────────────────┼───────────────────────────────┘
                              │
                              │ PostgreSQL (asyncpg)
                              │
┌─────────────────────────────▼───────────────────────────────┐
│            Neon Serverless PostgreSQL                        │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   Documents  │  │    Chunks    │  │   Metadata    │      │
│  │   (Metadata) │  │  (Vectors)    │  │   Options    │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │         pgvector Extension (1536-dim embeddings)      │  │
│  └──────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────┘
```

### Data Flow

**Document Ingestion Flow**:

```text
User Upload → Frontend → FastAPI /extract-metadata → Document Service
→ Gemini AI (metadata extraction) → Frontend (metadata editing)
→ /anonymize → Gemini AI (anonymization) → /submit-document
→ Chunking Service → Embedding Service → Database Storage
```

**Search Flow**:

```text
User Query → Frontend → FastAPI /search-documents → Query Engine
→ Embedding Service (query embedding) → Vector Search (pgvector)
→ Context Retrieval → Gemini AI (RAG) → Response to Frontend
```

---

## Frontend Setup

### Framework & Core Dependencies

**Next.js 15.5.4** with App Router architecture:
- **React 19.1.0**: Latest React with Server Components support
- **TypeScript 5**: Full type safety
- **Turbopack**: Fast bundler for development (`--turbopack` flag)

### Key Frontend Dependencies

```json
{
  "next": "15.5.4",
  "react": "19.1.0",
  "react-dom": "19.1.0",
  "typescript": "^5",
  
  // State Management
  "@tanstack/react-query": "^5.90.2",
  "@tanstack/react-query-devtools": "^5.90.2",
  
  // Authentication
  "better-auth": "^1.3.34",
  
  // UI Components
  "@radix-ui/*": "Multiple Radix UI primitives",
  "lucide-react": "^0.544.0", // Icons
  "framer-motion": "^12.23.24", // Animations
  "sonner": "^2.0.7", // Toast notifications
  
  // Styling
  "tailwindcss": "^4",
  "class-variance-authority": "^0.7.1",
  "clsx": "^2.1.1",
  "tailwind-merge": "^3.3.1",
  "next-themes": "^0.4.6", // Dark mode
  
  // Database (for Better Auth)
  "drizzle-orm": "^0.44.7",
  "@neondatabase/serverless": "^1.0.2",
  "pg": "^8.16.3"
}
```

### Project Structure

```plaintext
app/
├── page.tsx                 # Home page with feature cards
├── layout.tsx               # Root layout with providers
├── providers.tsx            # React Query + Theme providers
├── globals.css             # Tailwind CSS + theme variables
│
├── api/                    # Next.js API routes
│   ├── auth/[...all]/      # Better Auth catch-all route
│   ├── documents/          # Document management endpoints
│   ├── conversations/      # Chat/conversation endpoints
│   └── admin/              # Admin user management
│
├── chat/                   # Chat interface pages
├── ingest/                 # Document ingestion workflow
├── document-management/    # Document listing/filtering
├── user-management/        # Admin user management
├── sign-in/                # Authentication pages
└── sign-up/
```

### TypeScript Configuration

**`tsconfig.json`**:
- Target: ES2017
- Module: ESNext
- Module Resolution: Bundler (for Next.js)
- Path aliases: `@/*` → root directory
- Strict mode enabled

### Next.js Configuration

**`next.config.ts`**: Minimal configuration (defaults used)

### State Management

**TanStack Query (React Query)**:
- Global QueryClient configured in `app/providers.tsx`
- Default options:
  - `staleTime`: 60 seconds
  - `refetchOnWindowFocus`: false
  - `retry`: 1 for mutations
- DevTools enabled in development

**Usage Pattern**:
```typescript
import { useQuery, useMutation } from '@tanstack/react-query'

const { data, isLoading } = useQuery({
  queryKey: ['documents'],
  queryFn: fetchDocuments
})
```

---

## Backend Setup

### Framework & Core Dependencies

**FastAPI 0.118+** with async/await support:
- **Python 3.13+**: Latest Python version
- **Uvicorn**: ASGI server
- **Pydantic 2.11.9**: Data validation and settings management

### Key Backend Dependencies

```toml
# api/pyproject.toml
[project]
requires-python = ">=3.13"
dependencies = [
    "fastapi>=0.118.0",
    "uvicorn>=0.37.0",
    "pydantic>=2.11.9",
    "pydantic-settings>=2.11.0",
    
    # Database
    "sqlalchemy>=2.0.44",
    "pgvector>=0.4.1",
    "psycopg[binary]>=3.2.12",
    "asyncpg>=0.30.0",
    
    # AI/ML
    "google-genai>=1.39.1",
    "sentence-transformers>=3.3.1",
    
    # Document Processing
    "docling>=2.20.0",
    "pymupdf>=1.26.4",
    "python-docx>=1.1.2",
    "pillow>=11.3.0",
    
    # Utilities
    "python-jose[cryptography]>=3.3.0", # JWT verification
    "httpx>=0.27.2", # HTTP client for Better Auth JWKS
    "python-multipart>=0.0.20", # File uploads
]
```

### Project Structure

```plaintext
api/
├── index.py                # FastAPI app + route definitions
├── config.py              # Pydantic settings
├── dependencies.py        # FastAPI dependency injection
├── enums.py               # Type-safe enums
│
├── db/                    # Database layer
│   ├── base.py           # SQLAlchemy base classes
│   ├── models.py         # ORM models
│   └── session.py        # Async session management
│
├── schemas/               # Pydantic schemas
│   ├── api.py            # API request/response models
│   ├── document.py       # Document models
│   ├── chunk.py          # Chunk models
│   └── metadata.py       # Metadata models
│
├── repositories/          # Data access layer
│   ├── document.py       # Document repository
│   ├── chunk.py          # Chunk repository
│   └── metadata.py       # Metadata repository
│
├── services/              # Business logic
│   ├── document_service.py      # Document processing
│   ├── embedding_service.py     # Vector embeddings
│   ├── chunking_service.py      # Text chunking
│   ├── query_engine_service.py  # RAG query engine
│   ├── gemini_service.py        # Gemini AI integration
│   └── ...
│
└── utils/
    └── auth.py            # Better Auth JWT verification
```

### Configuration Management

**Pydantic Settings** (`api/config.py`):
- Environment variables loaded from `.env`
- Type-safe configuration with validation
- Key settings:
  - `DATABASE_URI`: Neon PostgreSQL connection string (requires `sslmode=require`)
  - `GOOGLE_API_KEY`: Gemini API key
  - `BETTER_AUTH_BASE_URL`: Better Auth deployment URL
  - `CORS_ORIGINS`: Allowed frontend origins
  - `GEMINI_MODEL`: Model version (default: `gemini-2.5-flash`)
  - `EMBEDDING_MODEL`: Embedding model (default: `gemini-embedding-001`)
  - `EMBEDDING_DIMENSION`: 1536 (Gemini embedding dimension)

### Application Lifecycle

**Lifespan Management** (`api/index.py`):
```python
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Initialize database
    await init_db()
    yield
    # Shutdown: Close connections
    await close_db()
```

### CORS Configuration

- Allows credentials
- Configurable origins via `CORS_ORIGINS` env var
- Preflight caching: 1 hour

### Authentication Middleware

All routes (except `/health`, `/docs`, `/redoc`) require JWT authentication:
- Extracts Bearer token from `Authorization` header
- Verifies token against Better Auth JWKS endpoint
- Caches JWKS for 10 minutes (configurable)
- Makes user claims available in `request.state.user`

---

## Database & ORM

### Database: Neon Serverless PostgreSQL

**Neon** is a serverless PostgreSQL platform:
- Auto-scaling compute
- Branching support
- Built-in connection pooling
- **pgvector extension** for vector similarity search

### ORM: SQLAlchemy 2.0+ (Async)

**Async SQLAlchemy** with modern patterns:
- Declarative base with type hints
- Async session management
- Connection pooling optimized for serverless

### Connection Management

**`api/db/session.py`**:
- Engine configured for `asyncpg` driver
- Pool size: 5 (optimized for Neon serverless)
- `pool_pre_ping`: True (wakes up serverless connections)
- SSL enabled (required for Neon)
- Connection timeout: 10s, Query timeout: 30s

**Session Factory**:
```python
AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
    autocommit=False,
)
```

### Database Models

#### 1. User Model
- **Table**: `user` (Better Auth managed)
- **Primary Key**: `id` (text, not UUID)
- **Fields**: `name`, `email`, `emailVerified`, `image`, `role`, `banned`, etc.
- **Relationship**: One-to-many with `Document`

#### 2. Document Model
- **Table**: `documents`
- **Primary Key**: `id` (UUID)
- **Key Fields**:
  - File info: `file_name`, `file_type`, `file_size`, `processing_method`
  - Metadata: `anonymized_title`, `year_of_study`, `study_region`, `company_name`
  - Arrays: `client_categories`, `study_types`, `research_methodologies`, `consumer_segments`, `miscellaneous_tags`
  - Content: `anonymized_text`, `document_description`
  - JSONB: `jargons` (jargon replacements)
  - Stats: `total_chunks`, `token_count`
  - Foreign Key: `created_by` → `user.id`
- **Indexes**:
  - GIN indexes on array columns for fast filtering
  - B-tree indexes on `file_name`, `study_region`, `status`, `created_at`
- **Relationships**:
  - One-to-many with `DocumentChunk`
  - Many-to-one with `User` (creator)

#### 3. DocumentChunk Model
- **Table**: `document_chunks`
- **Primary Key**: `id` (UUID)
- **Key Fields**:
  - `document_id`: Foreign key to `documents`
  - `chunk_index`: Sequential chunk number
  - `chunk_text`: Original text
  - `enriched_text`: Text with metadata context
  - `embedding`: Vector(1536) - pgvector column
- **Indexes**:
  - **IVFFlat index** on `embedding` for fast similarity search
  - B-tree index on `document_id`
  - Unique constraint on `(document_id, chunk_index)`

#### 4. MetadataOption Model
- **Table**: `metadata_options`
- **Primary Key**: `id` (UUID)
- **Fields**: `category`, `value`, `is_active`
- **Indexes**: B-tree on `category`, `is_active`, unique on `(category, value)`

### Base Model Pattern

**`api/db/base.py`**:
- `BaseModel`: Abstract base with UUID primary key and timestamps
- `UUIDMixin`: UUID primary key generation
- `TimestampMixin`: `created_at`, `updated_at` with timezone

### Repository Pattern

**Data Access Layer** (`api/repositories/`):
- Encapsulates database operations
- Type-safe with SQLAlchemy models
- Async/await throughout
- Examples:
  - `DocumentRepository`: CRUD for documents
  - `ChunkRepository`: Chunk management
  - `MetadataRepository`: Metadata options

**Usage**:
```python
@app.post("/documents")
async def create_document(
    repo: DocumentRepository = Depends(get_document_repository)
):
    document = await repo.create(document_data)
    return document
```

### Vector Search with pgvector

**pgvector Extension**:
- Enables PostgreSQL to store and query vector embeddings
- **IVFFlat index** for approximate nearest neighbor search
- Cosine similarity for semantic search

**Query Example**:
```sql
SELECT chunk_text, embedding <=> query_embedding AS similarity
FROM document_chunks
ORDER BY similarity
LIMIT 10;
```

**SQLAlchemy Integration**:
```python
from pgvector.sqlalchemy import Vector

embedding: Mapped[Optional[List[float]]] = mapped_column(
    Vector(1536),
    nullable=True
)
```

---

## Authentication

### Better Auth Integration

**Better Auth** is a modern authentication library for Next.js:
- JWT-based authentication
- Session management
- User management with roles
- OAuth support (Google, GitHub)

### Frontend Authentication

**Setup** (`auth.ts`):
```typescript
export const auth = betterAuth({
    database: drizzleAdapter(db, {
        provider: 'pg',
        schema: { user, session, account, verification, jwks }
    }),
    basePath: '/api/auth',
    plugins: [
        admin(), // Admin plugin for user management
        jwt({ jwks: { keyPairConfig: { alg: "RS256" } } })
    ],
    user: {
        additionalFields: {
            accountStatus: { type: 'string', defaultValue: 'pending' }
        }
    }
})
```

**Client** (`lib/auth-client.ts`):
- React hooks: `useSession`, `signIn`, `signOut`, `signUp`
- JWT token management: Automatically extracts and stores JWT from `set-auth-jwt` header
- Admin client plugin for user management

**Usage in Components**:
```typescript
import { useSession } from "@/lib/auth-client"

const { data: session } = useSession()
const isAdmin = session?.user?.role === "admin"
```

### Backend Authentication

**JWT Verification** (`api/utils/auth.py`):
- Extracts Bearer token from `Authorization` header
- Fetches JWKS from Better Auth endpoint
- Caches JWKS for 10 minutes (configurable)
- Verifies token signature, expiration, issuer, audience
- Returns decoded claims

**Middleware** (`api/index.py`):
```python
@app.middleware("http")
async def better_auth_middleware(request: Request, call_next):
    # Skip auth for public paths
    if path in PUBLIC_PATHS:
        return await call_next(request)
    
    # Verify JWT
    claims = await authenticate_bearer_token(
        request.headers.get("Authorization")
    )
    request.state.user = claims
    return await call_next(request)
```

**Accessing User in Routes**:
```python
@app.post("/submit-document")
async def submit_document(request: Request, ...):
    user_claims = request.state.user
    user_id = user_claims.get('sub')  # Better Auth user ID
```

### Database Schema

Better Auth uses its own tables:
- `user`: User accounts
- `session`: Active sessions
- `account`: OAuth accounts
- `verification`: Email verification tokens
- `jwks`: JSON Web Key Set for JWT signing

**Foreign Key Relationship**:
- `documents.created_by` → `user.id` (text foreign key)

---

## Styling & UI Components

### Tailwind CSS 4

**Configuration**:
- Uses Tailwind CSS 4 with new `@theme` directive
- Custom CSS variables for theming
- Dark mode support via `next-themes`

**Theme Variables** (`app/globals.css`):
- Color system: Uses OKLCH color space for better color manipulation
- CSS variables for all colors (primary, secondary, muted, accent, destructive, etc.)
- Responsive design utilities
- Custom radius values

**Dark Mode**:
- System preference detection
- Manual toggle via `ThemeProvider`
- Smooth transitions

### Component Library: shadcn/ui

**shadcn/ui** is a collection of reusable components built on Radix UI:
- **Style**: "new-york" variant
- **Base Color**: Neutral
- **Icon Library**: Lucide React

**Configuration** (`components.json`):
```json
{
  "style": "new-york",
  "rsc": true,
  "tsx": true,
  "tailwind": {
    "css": "app/globals.css",
    "baseColor": "neutral",
    "cssVariables": true
  },
  "iconLibrary": "lucide"
}
```

### Available UI Components

Located in `components/ui/`:
- **Layout**: `card`, `separator`, `scroll-area`
- **Forms**: `input`, `textarea`, `select`, `checkbox`, `label`
- **Overlays**: `dialog`, `popover`, `alert-dialog`, `dropdown-menu`, `tooltip`
- **Feedback**: `alert`, `progress`, `sonner` (toast)
- **Data Display**: `table`, `badge`, `avatar`, `accordion`, `tabs`
- **Custom**: `chip-multi-select`, `multi-select`, `file-uploader`

**Component Pattern**:
```typescript
// Example: Button component
import { Button } from "@/components/ui/button"

<Button variant="default" size="lg">
  Click me
</Button>
```

### Typography

**Font**: Poppins (Google Fonts)
- Weights: 100, 200, 400, 700, 800
- Loaded in `app/layout.tsx`

**Typography Plugin**: `@tailwindcss/typography` for prose styling

### Animations

**Framer Motion**: Used for complex animations
- Page transitions
- Component animations
- Gesture support

---

## Frontend-Backend Integration

### API Communication

**Base URL Configuration**:
- Frontend: Reads from environment variable or defaults to current origin
- Backend: CORS configured to accept requests from frontend origins

### Request Pattern

**1. Authentication**:
```typescript
// Frontend: Include JWT in Authorization header
const response = await fetch(`${API_URL}/submit-document`, {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${jwtToken}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify(data)
})
```

**2. React Query Integration**:
```typescript
const { data, isLoading } = useQuery({
  queryKey: ['documents'],
  queryFn: async () => {
    const token = getBetterAuthToken()
    const res = await fetch(`${API_URL}/documents`, {
      headers: { 'Authorization': `Bearer ${token}` }
    })
    return res.json()
  }
})
```

### API Route Handlers (Next.js)

**Next.js API Routes** (`app/api/`):
- Proxy requests to Better Auth: `app/api/auth/[...all]/route.ts`
- Document management: `app/api/documents/route.ts`
- Conversation management: `app/api/conversations/route.ts`
- Admin endpoints: `app/api/admin/*/route.ts`

**Pattern**:
```typescript
// app/api/documents/route.ts
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session) return new Response('Unauthorized', { status: 401 })
  
  // Fetch from FastAPI backend
  const res = await fetch(`${BACKEND_URL}/documents`, {
    headers: { 'Authorization': `Bearer ${session.token}` }
  })
  return Response.json(await res.json())
}
```

### Error Handling

**Frontend**:
- React Query handles errors automatically
- Toast notifications via `sonner` for user feedback
- Error boundaries for component-level error handling

**Backend**:
- FastAPI automatic error responses
- Structured error format:
```json
{
  "success": false,
  "errors": ["Error message"],
  "message": "Human-readable message"
}
```

### File Upload

**Multipart Form Data**:
```typescript
const formData = new FormData()
formData.append('file', file)

const response = await fetch(`${API_URL}/extract-metadata`, {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`
  },
  body: formData
})
```

---

## Core Services

### 1. Document Service

**Purpose**: Unified document processing for multiple file types

**File Type Support**:
- **PDF**: Image-based processing with Gemini Vision
- **PPTX**: Image-based processing with Gemini Vision
- **DOCX**: Text extraction with Docling
- **XLSX**: Text extraction with Docling
- **TXT**: Direct text processing

**Key Methods**:
- `detect_file_type(filename)`: Detect file type from extension
- `extract_metadata_from_document()`: Extract metadata using Gemini
- `generate_document_description()`: Generate document summary
- `should_use_gemini_by_default()`: Auto-determine Gemini usage

**Processing Flow**:
1. Detect file type
2. Route to appropriate processor (ImageDocumentService or DoclingService)
3. Extract text/content
4. Use Gemini for metadata extraction (if enabled)
5. Return structured metadata

### 2. Embedding Service

**Purpose**: Generate vector embeddings for semantic search

**Model**: `gemini-embedding-001`
- **Dimension**: 1536
- **Batch Support**: Yes (efficient batch processing)

**Key Methods**:
- `generate_embedding(text)`: Single text embedding
- `generate_embeddings_batch(texts)`: Batch embeddings
- `compute_similarity(emb1, emb2)`: Cosine similarity

**Usage**:
```python
embedding_service = EmbeddingService()
embedding = embedding_service.generate_embedding("query text")
```

### 3. Chunking Service

**Purpose**: Split documents into chunks for vector storage

**Strategy**:
- Semantic chunking with overlap
- Metadata enrichment (file name, type, etc.)
- Token counting for cost estimation

**Output**:
- List of chunks with `chunk_index`, `text`, `enriched_text`, `metadata`

### 4. Query Engine Service

**Purpose**: Intelligent document search with RAG

**Query Routing**:
- **Full Context Mode**: Uses complete document content when token count < 150k
- **Vector Search Mode**: Uses similarity search for larger document sets

**RAG Pipeline**:
1. Generate query embedding
2. Vector similarity search (pgvector)
3. Retrieve top-k relevant chunks
4. Build context from chunks
5. Send to Gemini with context + query
6. Return AI-generated response

**Conversation History**: Supports multi-turn conversations

### 5. Gemini Service

**Purpose**: AI content generation and processing

**Models Used**:
- **Content Generation**: `gemini-2.5-flash`
- **Embeddings**: `gemini-embedding-001`
- **Vision**: Gemini Vision API for PDF/PPTX

**Key Functions**:
- `extract_metadata_from_text()`: Extract structured metadata
- `anonymize_content()`: Anonymize content with jargon replacements
- `generate_response()`: RAG response generation

### 6. Conversation Memory Service

**Purpose**: Manage conversation history for chat interface

**Storage**: Database-backed conversation storage
- Conversation records
- Message history
- Context preservation

---

## API Endpoints

### Public Endpoints

- `GET /health`: Health check
- `GET /docs`: Swagger UI documentation
- `GET /redoc`: ReDoc documentation

### Document Processing

- `POST /extract-metadata`: Extract metadata from uploaded file
  - **Input**: Multipart form with `file`
  - **Output**: Metadata structure with all fields
- `POST /generate-description`: Generate document description
  - **Input**: Multipart form with `file`
  - **Output**: Generated description text
- `POST /anonymize`: Anonymize text content
  - **Input**: `AnonymizeRequest` (content, category, jargons)
  - **Output**: Anonymized content
- `POST /submit-document`: Store document with embeddings
  - **Input**: `DocumentSubmitRequest` (full document data)
  - **Output**: Document ID and status

### Search & Retrieval

- `POST /search-documents`: Search documents with RAG
  - **Input**: `DocumentSearchRequest` (query, filters, conversation_history)
  - **Output**: Search results with AI response
- `GET /documents`: List all documents (with pagination)
  - **Query Params**: `limit`, `skip`
  - **Output**: Document list with metadata

### Metadata Management

- `GET /metadata-options`: Get all metadata options grouped by category
- `GET /metadata-options/{category}`: Get options for specific category
- `POST /metadata-options`: Create new metadata option
- `PUT /metadata-options/{option_id}`: Update metadata option
- `DELETE /metadata-options/{option_id}`: Delete (soft delete) option

### Request/Response Schemas

All endpoints use Pydantic schemas for validation:
- Request models: Validate input data
- Response models: Ensure consistent output format
- Type safety: Full type hints throughout

**Example Schema**:
```python
class DocumentSubmitRequest(BaseModel):
    file_name: str
    file_type: str
    anonymized_text: str
    metadata: ExtractedMetadata
    # ... more fields
```

---

## Development Setup

### Prerequisites

- **Node.js**: 20+ (for Next.js)
- **Python**: 3.13+ (for FastAPI)
- **PostgreSQL**: Neon account (or local PostgreSQL with pgvector)
- **Google AI Studio**: API key for Gemini

### Frontend Setup

```bash
# Install dependencies
npm install

# Create environment file
cp .env.example .env.local

# Configure environment variables
# NEXT_PUBLIC_APP_URL=http://localhost:3000
# DATABASE_URL=postgresql://... (for Better Auth)
# BETTER_AUTH_SECRET=...
# GOOGLE_CLIENT_ID=... (optional, for OAuth)
# GITHUB_CLIENT_ID=... (optional, for OAuth)

# Run database migrations (Better Auth)
npm run auth:migrate

# Start development server
npm run dev
```

### Backend Setup

```bash
# Navigate to API directory
cd api

# Install dependencies (using uv, recommended)
uv sync

# Or using pip
pip install -e .

# Create environment file
cat > .env << EOF
DATABASE_URI=postgresql://user:pass@host.neon.tech/db?sslmode=require
GOOGLE_API_KEY=your_gemini_api_key
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
PORT=8000
BETTER_AUTH_BASE_URL=http://localhost:3000
BETTER_AUTH_AUDIENCE=http://localhost:3000
EOF

# Run database migrations (create tables)
python migrate_to_neon.py

# Start API server
uv run python run.py
# Or: python run.py
```

### Database Setup

**Neon Setup**:
1. Create account at https://console.neon.tech/
2. Create new project
3. Enable **pgvector** extension (Extensions tab)
4. Copy connection string (add `?sslmode=require`)
5. Run migrations

**Local PostgreSQL** (alternative):

```sql
-- Install pgvector extension
CREATE EXTENSION vector;
```

```bash
# Run migrations
python api/migrate_to_neon.py
```

### Environment Variables

**Frontend** (`.env.local`):

```env
NEXT_PUBLIC_APP_URL=http://localhost:3000
DATABASE_URL=postgresql://... (Better Auth database)
BETTER_AUTH_SECRET=your-secret-key
GOOGLE_CLIENT_ID=... (optional)
GOOGLE_CLIENT_SECRET=... (optional)
GITHUB_CLIENT_ID=... (optional)
GITHUB_CLIENT_SECRET=... (optional)
```

**Backend** (`api/.env`):

```env
DATABASE_URI=postgresql://user:pass@host.neon.tech/db?sslmode=require
GOOGLE_API_KEY=your_gemini_api_key
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
PORT=8000
GEMINI_MODEL=gemini-2.5-flash
BETTER_AUTH_BASE_URL=http://localhost:3000
BETTER_AUTH_AUDIENCE=http://localhost:3000
BETTER_AUTH_ISSUER=http://localhost:3000
```

### Development Scripts

**Frontend**:
- `npm run dev`: Start Next.js dev server (Turbopack)
- `npm run build`: Build for production
- `npm run start`: Start production server
- `npm run lint`: Run ESLint
- `npm run auth:migrate`: Run Better Auth migrations
- `npm run db:studio`: Open Drizzle Studio (database GUI)

**Backend**:
- `python run.py`: Start FastAPI server (development)
- `uvicorn api.index:app --reload`: Alternative start command
- `python migrate_to_neon.py`: Run database migrations

### Testing

**Frontend**: (Add test framework as needed)
- Jest + React Testing Library
- Playwright for E2E

**Backend**: (Add test framework as needed)
- pytest for unit/integration tests
- httpx for API testing

---

## Additional Notes

### Performance Optimizations

1. **Vector Search**: IVFFlat index for fast similarity search
2. **Connection Pooling**: Optimized pool size for serverless
3. **Batch Processing**: Embeddings generated in batches
4. **Caching**: JWKS cached for 10 minutes
5. **Query Optimization**: GIN indexes on array columns

### Security Considerations

1. **JWT Verification**: All routes protected (except public)
2. **CORS**: Restricted to configured origins
3. **SSL**: Required for database connections
4. **Input Validation**: Pydantic schemas validate all inputs
5. **SQL Injection**: SQLAlchemy ORM prevents injection

### Scalability

1. **Serverless Database**: Neon auto-scales
2. **Stateless Backend**: Easy horizontal scaling
3. **Vector Search**: Efficient with pgvector
4. **Async Operations**: Non-blocking I/O throughout

### Future Enhancements

- [ ] Real-time updates via WebSockets
- [ ] Advanced analytics dashboard
- [ ] Multi-tenant support
- [ ] Document versioning
- [ ] Advanced search filters
- [ ] Export functionality
- [ ] API rate limiting
- [ ] Background job processing

---

## Conclusion

This documentation provides a comprehensive overview of the Quantum Knowledge Hub architecture, setup, and development practices. The system is built with modern, scalable technologies and follows best practices for security, performance, and maintainability.

For questions or contributions, please refer to the project repository or contact the development team.

