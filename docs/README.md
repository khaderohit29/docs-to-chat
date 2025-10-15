# Quantum Documentation

**Quantum** is an intelligent document processing and chat assistant that enables document ingestion, anonymization, semantic search, and AI-powered conversations.

## Overview

Quantum combines document processing with AI-powered chat to provide:
- **Document Ingestion**: Upload and process PDFs, PPTX, DOCX, XLSX, TXT files
- **Metadata Extraction**: Automatic extraction using Gemini AI
- **Content Anonymization**: Replace PII and company-specific information
- **Semantic Search**: Vector-based document search with embeddings
- **AI Chat**: RAG-based conversations with your documents

## Technology Stack

**Frontend:**
- Next.js 15 (React 19)
- TypeScript
- TailwindCSS + shadcn/ui
- TanStack Query

**Backend:**
- FastAPI (Python)
- PostgreSQL with pgvector extension
- Google Gemini AI
- Docling (document processing)
- Sentence Transformers (embeddings)

## Quick Links

- [Architecture](./ARCHITECTURE.md) - System design and components
- [Setup Guide](./SETUP.md) - Installation and configuration
- [API Documentation](./API.md) - Backend endpoints and services
- [Frontend Guide](./FRONTEND.md) - Frontend structure and components
- [Database Schema](./DATABASE.md) - Database structure and design

## Key Features

### Document Processing
- Multi-format support (PDF, PPTX, DOCX, XLSX, TXT)
- Image-based processing for PDF/PPTX via Gemini Vision
- Text-based processing for DOCX/XLSX/TXT
- Automatic metadata extraction
- Document description generation

### Content Anonymization
- PII removal (names, emails, phone numbers)
- Jargon replacement with custom mappings
- Company name anonymization
- Content restructuring with markdown headings

### Search & Retrieval
- Vector embeddings using BGE-base-en-v1.5
- Chunk-based similarity search with pgvector
- Context-aware chunking with Docling's HybridChunker
- Metadata filtering (categories, year, region)

### AI Chat
- RAG (Retrieval-Augmented Generation) responses
- Context from relevant document chunks
- Conversational interface with history
- Source document references

## Getting Started

1. **Prerequisites**: Python 3.11+, Node.js 18+, PostgreSQL 16+
2. **Clone repository**: `git clone <repo-url>`
3. **Setup backend**: Follow [Setup Guide](./SETUP.md#backend-setup)
4. **Setup frontend**: Follow [Setup Guide](./SETUP.md#frontend-setup)
5. **Configure environment**: Set up `.env` files with API keys
6. **Run services**: Start PostgreSQL, backend API, and frontend

## Project Structure

```
quantum/
├── api/                # FastAPI backend
│   ├── services/      # Business logic services
│   ├── models.py      # Pydantic models
│   ├── index.py       # API routes
│   └── config.py      # Configuration
├── app/               # Next.js frontend
│   ├── chat/         # Chat interface
│   ├── injest/       # Document ingestion
│   └── layout.tsx    # Root layout
├── components/        # React components
│   ├── chat/         # Chat UI components
│   ├── injest/       # Ingestion UI components
│   └── ui/           # Shared UI components
└── docs/             # Documentation
```

## Environment Variables

**Backend (api/.env):**
- `GOOGLE_API_KEY` - Gemini API key (required)
- `DATABASE_URL` - PostgreSQL connection string
- `CORS_ORIGINS` - Allowed frontend origins

**Frontend (.env.local):**
- `NEXT_PUBLIC_API_URL` - Backend API URL

## License

[Your License Here]

