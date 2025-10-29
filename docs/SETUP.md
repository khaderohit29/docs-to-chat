# Setup Guide

## Prerequisites

- **Python**: 3.11 or higher (3.13+ recommended)
- **Node.js**: 18.x or higher
- **Neon Account**: Sign up at [console.neon.tech](https://console.neon.tech/)
- **Git**: Latest version
- **Google Gemini API Key**: Get from [AI Studio](https://aistudio.google.com/app/apikey)
- **uv**: (Optional) Fast Python package manager - [Install uv](https://docs.astral.sh/uv/)

## Quick Start

```bash
# Clone repository
git clone <repo-url>
cd quantum

# Setup backend with uv (recommended)
cd api
uv sync  # Installs all dependencies in virtual environment

# Or with standard Python
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -e .

# Configure environment
# Edit api/.env with your Neon credentials:
# DATABASE_URI=postgresql://user:pass@ep-xxx.neon.tech/quantum?sslmode=require
# GOOGLE_API_KEY=your_key_here

# Run one-time database migration
python migrate_to_neon.py

# Setup frontend
cd ..
npm install

# Start services
cd api && uv run python run.py  # Backend (or: python run.py)
npm run dev  # Frontend (from project root)
```

Access:
- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- API Docs: http://localhost:8000/docs
- Neon Console: https://console.neon.tech/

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

**Using uv (Recommended - Fast!):**
```bash
uv sync
```

**Using pip:**
```bash
pip install -e .
```

**Key Dependencies:**
- `fastapi` - Web framework
- `uvicorn` - ASGI server
- `psycopg[binary,pool]` - PostgreSQL async driver with connection pooling
- `google-genai` - Gemini AI SDK
- `sentence-transformers` - Embeddings
- `docling` - Document processing
- `python-multipart` - File uploads
- `pydantic` - Data validation

### 3. Setup Neon Database

**Step 1: Create Neon Project**

1. Go to [console.neon.tech](https://console.neon.tech/)
2. Click "Create Project"
3. Name it `quantum`
4. Select your region
5. Click "Create Project"

**Step 2: Enable pgvector Extension**

1. In Neon Console, go to your project
2. Navigate to **Extensions** tab
3. Enable **pgvector** extension
4. Click "Enable"

**Step 3: Get Connection String**

1. In Neon Console, click **Connection Details**
2. Copy the connection string
3. Format: `postgresql://user:password@ep-xxx.region.aws.neon.tech/neondb?sslmode=require`

### 4. Initialize Database

Run the one-time migration script:

```bash
cd api
python migrate_to_neon.py
```

This will:
- ✓ Verify connection to Neon
- ✓ Check pgvector extension
- ✓ Create tables (documents, document_chunks, metadata_options)
- ✓ Create indexes for performance
- ✓ Insert default metadata options

**Schema Created:**
- `documents` - Main document metadata
- `document_chunks` - Chunked text with vector embeddings
- `metadata_options` - Dynamic metadata categories
- Indexes for vector search and filtering

### 5. Configure Environment

Create `api/.env`:

```bash
# Neon Database (REQUIRED)
# Get from Neon Console -> Connection Details
# MUST include ?sslmode=require
DATABASE_URI=postgresql://user:password@ep-xxx-xxx.region.aws.neon.tech/quantum?sslmode=require

# Google Gemini API (REQUIRED)
GOOGLE_API_KEY=your_gemini_api_key_here

# CORS
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000

# Server
PORT=8000

# AI Models
GEMINI_MODEL=gemini-2.5-flash

# Document Processing
MAX_IMAGE_SIDE_PX=1600
PDF_DPI=200
MAX_PAGES_TO_PROCESS=2

# RAG Configuration
RAG_MAX_OUTPUT_TOKENS=8192
```

**Get Gemini API Key:**
1. Visit https://aistudio.google.com/app/apikey
2. Click "Create API Key"
3. Copy key to `.env`

**Important Notes:**
- Use `DATABASE_URI` (not `DATABASE_URL`)
- Connection string MUST include `?sslmode=require`
- Neon automatically manages SSL/TLS certificates

### 6. Start Backend

```bash
cd api

# With uv (recommended)
uv run python run.py

# Or with standard Python
python run.py
```

**Expected Output:**
```
INFO:     Started server process [12345]
INFO:     Waiting for application startup.
✓ Neon database connection pool initialized successfully
INFO:     Application startup complete.
INFO:     Uvicorn running on http://localhost:8000
```

**Verify:**
```bash
curl http://localhost:8000/health
# {"status":"ok","version":"3.0.0"}
```

**Common Issues:**
- If you see "pgvector extension not found" - Enable it in Neon Console
- If connection fails - Check DATABASE_URI includes `?sslmode=require`
- If "database not found" - Run `python migrate_to_neon.py` first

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
uv sync --no-dev  # or: pip install -e .

# Use production ASGI server
uvicorn api.index:app \
  --host 0.0.0.0 \
  --port 8000 \
  --workers 2 \
  --timeout-keep-alive 30
```

**Environment Variables:**
```bash
# Neon Production Database
DATABASE_URI=postgresql://user:pass@ep-xxx.neon.tech/quantum?sslmode=require

# Production CORS
CORS_ORIGINS=https://yourdomain.com

# API Keys
GOOGLE_API_KEY=your_production_key
```

**Neon Production Tips:**
- Use [Neon's connection pooling](https://neon.tech/docs/connect/connection-pooling)
- Enable [autoscaling](https://neon.tech/docs/introduction/autoscaling) for traffic spikes
- Set up [read replicas](https://neon.tech/docs/introduction/read-replicas) for better performance
- Configure [automated backups](https://neon.tech/docs/introduction/backups)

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

## Deployment Platforms

### Recommended Stack

**Backend:** Railway, Render, or Fly.io
- Deploy FastAPI app with Neon connection
- No database container needed (use Neon cloud)
- Automatic scaling and monitoring

**Frontend:** Vercel or Netlify  
- One-click Next.js deployment
- Edge functions for optimal performance
- Automatic HTTPS

**Database:** Neon (Already cloud-based!)
- Serverless Postgres with autoscaling
- Automatic backups and point-in-time recovery
- Built-in connection pooling

### Example: Railway Deployment

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login and create project
railway login
railway init

# Deploy backend
cd api
railway up

# Set environment variables in Railway dashboard
# DATABASE_URI=your_neon_connection_string
# GOOGLE_API_KEY=your_key
```

### Example: Vercel Deployment (Frontend)

```bash
# Install Vercel CLI
npm install -g vercel

# Deploy from project root
vercel

# Set environment variable
# NEXT_PUBLIC_API_URL=https://your-api-url.railway.app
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
# Check DATABASE_URI is set correctly
cat api/.env | grep DATABASE_URI

# Verify Neon project is active
# Go to: https://console.neon.tech/

# Test connection with psql
psql "your-neon-connection-string"

# Common issues:
# - Missing ?sslmode=require in connection string
# - Neon project suspended (free tier inactivity)
# - Incorrect credentials
```

**"pgvector extension not found"**
```bash
# Enable in Neon Console:
# 1. Go to https://console.neon.tech/
# 2. Select your project
# 3. Click "Extensions" tab
# 4. Enable "pgvector"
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

**"Migration failed" or "Tables not created"**
```bash
# Re-run migration script
cd api
python migrate_to_neon.py

# Check tables exist
psql "your-neon-connection-string" -c "\dt"

# Expected tables:
# - documents
# - document_chunks
# - metadata_options
```

**"Connection timeout"**
```bash
# Neon may sleep after inactivity (free tier)
# First request wakes it up (takes ~1-2 seconds)
# Subsequent requests are fast

# Solution: Use paid tier for always-active compute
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

1. **Upload your first document** via `/ingest`
2. **Search and chat** via `/chat`
3. **Customize** theme in `app/globals.css`
4. **Add authentication** (e.g., NextAuth.js)
5. **Configure monitoring** (e.g., Sentry)
6. **Setup CI/CD** for automated deployments

