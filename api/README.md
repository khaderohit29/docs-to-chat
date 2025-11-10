# Quantum API

FastAPI backend for Quantum Document Processor with Neon Serverless Postgres.

## Quick Start

### 1. Setup Environment

```bash
# Create .env file with your credentials
cat > .env << EOF
DATABASE_URI=postgresql://user:password@ep-xxx.region.aws.neon.tech/quantum?sslmode=require
GOOGLE_API_KEY=your_gemini_api_key_here
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
PORT=8000
GEMINI_MODEL=gemini-2.5-flash
BETTER_AUTH_BASE_URL=http://localhost:3000
BETTER_AUTH_AUDIENCE=http://localhost:3000
EOF
```

### 2. Install Dependencies

```bash
# With uv (recommended)
uv sync

# Or with pip
pip install -e .
```

### 3. Run Database Migration

```bash
# One-time setup - creates tables and indexes in Neon
python migrate_to_neon.py
```

### 4. Start API Server

```bash
# With uv
uv run python run.py

# Or with standard Python
python run.py
```

Server will be available at: http://localhost:8000

## API Documentation

Once running, visit:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## Database Management

### Check Tables

```bash
# Connect to your Neon database
psql "postgresql://user:password@ep-xxx.neon.tech/quantum?sslmode=require"

# List tables
\dt

# View documents
SELECT id, file_name, anonymized_title FROM documents;

# Count chunks
SELECT COUNT(*) FROM document_chunks;
```

### Verify Vector Extension

```bash
psql "your-connection-string" -c "SELECT * FROM pg_extension WHERE extname = 'vector'"
```

## Development

### Run Tests

```bash
pytest
```

### Add New Package

```bash
# With uv
cd api
uv add package-name

# Or with pip
pip install package-name
```

### Code Style

```bash
# Format code
black .

# Lint
ruff check .
```

## Troubleshooting

### Connection Issues

```bash
# Verify connection string
echo $DATABASE_URI

# Test connection
psql "$DATABASE_URI" -c "SELECT version()"
```

### pgvector Not Found

Enable pgvector extension in Neon Console:
1. Go to https://console.neon.tech/
2. Select your project
3. Click "Extensions" tab
4. Enable "pgvector"

### Migration Failed

```bash
# Re-run migration
python migrate_to_neon.py

# Check logs for errors
```

## Architecture

- **Framework**: FastAPI 0.118+
- **Database**: Neon Serverless Postgres with pgvector
- **AI**: Google Gemini 2.5 Flash
- **Embeddings**: BAAI/bge-base-en-v1.5
- **Document Processing**: Docling + PyMuPDF
- **Connection Pool**: psycopg[pool] async

## API Endpoints

- `GET /health` - Health check
- `POST /extract-metadata` - Extract document metadata
- `POST /generate-description` - Generate document description
- `POST /anonymize` - Anonymize content
- `POST /submit-document` - Store document with embeddings
- `POST /search-documents` - Vector search with RAG
- `GET /metadata-options` - Get metadata categories

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URI` | ✓ | - | Neon connection string with `?sslmode=require` |
| `GOOGLE_API_KEY` | ✓ | - | Gemini API key from AI Studio |
| `CORS_ORIGINS` | | `http://localhost:3000` | Allowed CORS origins |
| `PORT` | | `8000` | Server port |
| `GEMINI_MODEL` | | `gemini-2.5-flash` | Gemini model version |
| `MAX_IMAGE_SIDE_PX` | | `1600` | Max image processing size |
| `PDF_DPI` | | `200` | PDF rendering DPI |
| `MAX_PAGES_TO_PROCESS` | | `2` | Max pages for image processing |
| `BETTER_AUTH_BASE_URL` | ✓ | - | Base URL for your Better Auth deployment |
| `BETTER_AUTH_AUDIENCE` | | `BETTER_AUTH_BASE_URL` | Expected JWT audience |
| `BETTER_AUTH_ISSUER` | | `BETTER_AUTH_BASE_URL` | Expected JWT issuer |
| `BETTER_AUTH_JWKS_URL` | | `{BASE}/api/auth/jwks` | Override JWKS endpoint |
| `BETTER_AUTH_ALLOWED_ALGORITHMS` | | `RS256` | Accepted JWT algorithms |
| `BETTER_AUTH_JWKS_CACHE_SECONDS` | | `600` | JWKS cache duration |
| `BETTER_AUTH_HTTP_TIMEOUT` | | `5.0` | Timeout for Better Auth HTTP calls |

## Authentication

- Obtain a Better Auth JWT for the signed-in user via `/api/auth/token` or the `set-auth-jwt` response header.
- Send requests to this API with `Authorization: Bearer <token>`.
- The backend verifies tokens against the Better Auth JWKS endpoint and makes the decoded claims available in `request.state.user` and via the `get_current_user` dependency.
- Health checks (`/health`) and documentation routes (`/docs`, `/redoc`, `/openapi.json`) remain publicly accessible. Adjust the middleware exclusions in `api/index.py` if you need different behaviour.

## Links

- [Neon Console](https://console.neon.tech/)
- [Gemini API Keys](https://aistudio.google.com/app/apikey)
- [FastAPI Docs](https://fastapi.tiangolo.com/)
- [Project Documentation](../docs/)
