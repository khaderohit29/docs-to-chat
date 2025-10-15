# Setup Guide

## Prerequisites

- **Python**: 3.11 or higher
- **Node.js**: 18.x or higher
- **PostgreSQL**: 16.x or higher
- **Git**: Latest version
- **Google Gemini API Key**: Get from [AI Studio](https://aistudio.google.com/app/apikey)

## Quick Start

```bash
# Clone repository
git clone <repo-url>
cd quantum

# Setup backend
cd api
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# Setup frontend
cd ..
npm install

# Configure environment
cp api/.env.example api/.env
cp .env.example .env.local

# Start services
docker-compose up -d  # PostgreSQL
cd api && python run.py  # Backend
npm run dev  # Frontend
```

Access:
- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- API Docs: http://localhost:8000/docs

---

## Backend Setup

### 1. Create Virtual Environment

```bash
cd api
python -m venv .venv

# Activate
# Linux/Mac:
source .venv/bin/activate

# Windows:
.venv\Scripts\activate
```

### 2. Install Dependencies

```bash
pip install -r requirements.txt
```

**Key Dependencies:**
- `fastapi` - Web framework
- `uvicorn` - ASGI server
- `psycopg[binary]` - PostgreSQL driver
- `psycopg-pool` - Connection pooling
- `google-genai` - Gemini AI SDK
- `sentence-transformers` - Embeddings
- `docling` - Document processing
- `python-multipart` - File uploads
- `pydantic` - Data validation

### 3. Setup PostgreSQL

**Option A: Docker (Recommended)**

```bash
# From project root
docker-compose up -d

# Verify
docker ps
```

**Option B: Local Installation**

Install PostgreSQL 16+, then:

```sql
CREATE DATABASE quantum;
CREATE USER quantum_user WITH PASSWORD 'quantum_pass';
GRANT ALL PRIVILEGES ON DATABASE quantum TO quantum_user;

-- Enable pgvector extension
\c quantum
CREATE EXTENSION vector;
```

### 4. Initialize Database

```bash
# Run initialization script
psql -U quantum_user -d quantum -f init.sql

# Or connect and run manually
\i init.sql
```

**Schema Created:**
- `documents` table
- `document_chunks` table
- Indexes for performance

### 5. Configure Environment

Create `api/.env`:

```bash
# Required
GOOGLE_API_KEY=your_gemini_api_key_here

# Database
DATABASE_URL=postgresql://quantum_user:quantum_pass@localhost:5432/quantum

# CORS
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000

# Server
PORT=8000

# AI Models
GEMINI_MODEL=gemini-2.0-flash
EMBEDDING_MODEL=BAAI/bge-base-en-v1.5

# Processing
MAX_IMAGE_SIDE_PX=1600
PDF_DPI=200
MAX_PAGES_TO_PROCESS=2
```

**Get Gemini API Key:**
1. Visit https://aistudio.google.com/app/apikey
2. Click "Create API Key"
3. Copy key to `.env`

### 6. Start Backend

```bash
cd api
python run.py
```

**Output:**
```
INFO:     Started server process [12345]
INFO:     Waiting for application startup.
INFO:     Database connection pool initialized
INFO:     Application startup complete.
INFO:     Uvicorn running on http://localhost:8000
```

**Verify:**
```bash
curl http://localhost:8000/health
# {"status":"ok","version":"3.0.0"}
```

---

## Frontend Setup

### 1. Install Dependencies

```bash
# From project root
npm install
```

**Key Dependencies:**
- `next` - React framework
- `react` & `react-dom` - UI library
- `typescript` - Type safety
- `tailwindcss` - Styling
- `@tanstack/react-query` - API state
- `lucide-react` - Icons
- `@radix-ui/*` - UI primitives

### 2. Configure Environment

Create `.env.local`:

```bash
NEXT_PUBLIC_API_URL=http://localhost:8000
```

### 3. Start Development Server

```bash
npm run dev
```

**Output:**
```
▲ Next.js 15.5.4
- Local:        http://localhost:3000
- Environments: .env.local

✓ Starting...
✓ Ready in 2.3s
```

**Verify:**
Open http://localhost:3000 in browser

---

## Production Setup

### Backend Production

```bash
cd api

# Install production dependencies
pip install -r requirements.txt

# Use production ASGI server
gunicorn api.index:app \
  --workers 4 \
  --worker-class uvicorn.workers.UvicornWorker \
  --bind 0.0.0.0:8000 \
  --timeout 120 \
  --access-logfile - \
  --error-logfile -
```

**Environment Variables:**
```bash
DATABASE_URL=postgresql://user:pass@db-host:5432/quantum
CORS_ORIGINS=https://yourdomain.com
GOOGLE_API_KEY=your_production_key
```

### Frontend Production

```bash
# Build
npm run build

# Start
npm start
```

**Environment Variables:**
```bash
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
```

**Deployment Options:**
- Vercel (recommended for Next.js)
- AWS Amplify
- Docker container
- Traditional hosting (Nginx + Node)

---

## Docker Deployment

### Full Stack with Docker Compose

Create `docker-compose.prod.yml`:

```yaml
version: '3.8'

services:
  postgres:
    image: pgvector/pgvector:pg16
    environment:
      POSTGRES_DB: quantum
      POSTGRES_USER: quantum_user
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./init.sql:/docker-entrypoint-initdb.d/init.sql
    ports:
      - "5432:5432"
    restart: unless-stopped

  api:
    build:
      context: ./api
      dockerfile: Dockerfile
    environment:
      DATABASE_URL: postgresql://quantum_user:${DB_PASSWORD}@postgres:5432/quantum
      GOOGLE_API_KEY: ${GOOGLE_API_KEY}
      CORS_ORIGINS: ${FRONTEND_URL}
    depends_on:
      - postgres
    ports:
      - "8000:8000"
    restart: unless-stopped

  frontend:
    build:
      context: .
      dockerfile: Dockerfile
    environment:
      NEXT_PUBLIC_API_URL: ${API_URL}
    depends_on:
      - api
    ports:
      - "3000:3000"
    restart: unless-stopped

volumes:
  postgres_data:
```

**Deploy:**
```bash
docker-compose -f docker-compose.prod.yml up -d
```

---

## Troubleshooting

### Backend Issues

**"GOOGLE_API_KEY not set"**
```bash
# Check .env file exists
ls -la api/.env

# Verify key is set
cat api/.env | grep GOOGLE_API_KEY
```

**"Failed to connect to database"**
```bash
# Check PostgreSQL is running
docker ps | grep postgres

# Test connection
psql -U quantum_user -d quantum -h localhost

# Check DATABASE_URL in .env
```

**"Failed to load embedding model"**
```bash
# Ensure sufficient disk space (model ~500MB)
df -h

# Clear cache and retry
rm -rf ~/.cache/huggingface
```

### Frontend Issues

**"Failed to fetch"**
```bash
# Check API is running
curl http://localhost:8000/health

# Check NEXT_PUBLIC_API_URL
cat .env.local

# Check CORS settings in api/.env
```

**"Module not found"**
```bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm install
```

### Database Issues

**"Extension 'vector' does not exist"**
```sql
-- Connect as superuser
psql -U postgres

-- Install extension
\c quantum
CREATE EXTENSION vector;
```

**"Permission denied for table documents"**
```sql
-- Grant permissions
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO quantum_user;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO quantum_user;
```

---

## Development Tools

### API Testing

**Swagger UI:**
http://localhost:8000/docs

**cURL Examples:**
```bash
# Health check
curl http://localhost:8000/health

# Extract metadata
curl -X POST http://localhost:8000/extract-metadata \
  -F "file=@document.pdf"

# Search documents
curl -X POST http://localhost:8000/search-documents \
  -H "Content-Type: application/json" \
  -d '{"query":"consumer preferences","limit":5}'
```

### Database Management

**psql Commands:**
```sql
-- Connect
psql -U quantum_user -d quantum

-- List tables
\dt

-- View documents
SELECT id, file_name, anonymized_title FROM documents;

-- Count chunks
SELECT COUNT(*) FROM document_chunks;

-- Check vector dimensions
SELECT id, array_length(embedding, 1) FROM document_chunks LIMIT 5;
```

### Logs

**Backend Logs:**
```bash
# View logs
cd api
tail -f logs/app.log

# Or run with debug
python run.py --log-level debug
```

**Frontend Logs:**
```bash
# Browser console for client-side
# Terminal for server-side
npm run dev
```

---

## Next Steps

1. **Upload your first document** via `/injest`
2. **Search and chat** via `/chat`
3. **Customize** theme in `app/globals.css`
4. **Add authentication** (e.g., NextAuth.js)
5. **Configure monitoring** (e.g., Sentry)
6. **Setup CI/CD** for automated deployments

