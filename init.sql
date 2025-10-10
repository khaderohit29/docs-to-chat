-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Create documents table (parent document metadata)
CREATE TABLE IF NOT EXISTS documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- File information
    file_name VARCHAR(500) NOT NULL,
    file_type VARCHAR(50),
    file_size BIGINT,
    processing_method VARCHAR(50),
    
    -- Metadata fields (matching form field names)
    anonymized_title TEXT,
    year_of_study VARCHAR(10),
    study_region VARCHAR(100),
    status VARCHAR(50) DEFAULT 'uploaded',
    
    -- Multi-select fields (arrays)
    client_categories TEXT[],
    study_types TEXT[],
    research_methodologies TEXT[],
    consumer_segments TEXT[],
    miscellaneous_tags TEXT[],
    
    -- Anonymized content (full text)
    anonymized_text TEXT,
    document_description TEXT,
    
    -- Company jargons (stored as JSONB)
    jargons JSONB,
    
    -- Chunk count
    total_chunks INTEGER DEFAULT 0,
    
    -- Timestamps
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Create document_chunks table (individual chunks with embeddings)
CREATE TABLE IF NOT EXISTS document_chunks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    
    -- Chunk information
    chunk_index INTEGER NOT NULL,
    chunk_text TEXT NOT NULL,
    enriched_text TEXT NOT NULL,
    
    -- Vector embedding for this chunk (768 dimensions for bge-base-en-v1.5)
    embedding vector(768),
    
    -- Timestamps
    created_at TIMESTAMP DEFAULT NOW(),
    
    -- Unique constraint to prevent duplicate chunks
    UNIQUE(document_id, chunk_index)
);

-- Create indexes for document_chunks
CREATE INDEX IF NOT EXISTS chunks_embedding_idx ON document_chunks 
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);

CREATE INDEX IF NOT EXISTS chunks_document_id_idx ON document_chunks (document_id);
CREATE INDEX IF NOT EXISTS chunks_chunk_index_idx ON document_chunks (document_id, chunk_index);

-- Create index on created_at for sorting
CREATE INDEX IF NOT EXISTS documents_created_at_idx ON documents (created_at DESC);

-- Create index on status for filtering
CREATE INDEX IF NOT EXISTS documents_status_idx ON documents (status);

-- Create indexes on multi-select fields for filtering
CREATE INDEX IF NOT EXISTS documents_client_categories_idx ON documents USING GIN (client_categories);
CREATE INDEX IF NOT EXISTS documents_study_types_idx ON documents USING GIN (study_types);
CREATE INDEX IF NOT EXISTS documents_research_methodologies_idx ON documents USING GIN (research_methodologies);
CREATE INDEX IF NOT EXISTS documents_consumer_segments_idx ON documents USING GIN (consumer_segments);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger to automatically update updated_at
CREATE TRIGGER update_documents_updated_at 
    BEFORE UPDATE ON documents 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Create a view for document search
CREATE OR REPLACE VIEW documents_summary AS
SELECT 
    id,
    file_name,
    anonymized_title,
    year_of_study,
    client_categories,
    study_types,
    research_methodologies,
    consumer_segments,
    study_region,
    status,
    created_at,
    updated_at
FROM documents
ORDER BY created_at DESC;


