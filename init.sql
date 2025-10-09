-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Create documents table with vector embeddings
CREATE TABLE IF NOT EXISTS documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- File information
    file_name VARCHAR(500) NOT NULL,
    file_type VARCHAR(50),
    file_size BIGINT,
    processing_method VARCHAR(50),
    
    -- Metadata fields
    anonymized_title TEXT,
    year_of_study VARCHAR(10),
    countries_markets TEXT[],
    status VARCHAR(50) DEFAULT 'uploaded',
    research_methodologies TEXT[],
    study_type VARCHAR(100),
    document_type VARCHAR(100),
    client_category VARCHAR(100),
    client_anonymized_name VARCHAR(200),
    miscellaneous_tags TEXT[],
    team_access_region VARCHAR(100),
    consumer_segments TEXT[],
    
    -- Anonymized content
    anonymized_text TEXT,
    document_description TEXT,
    
    -- Company jargons (stored as JSONB)
    jargons JSONB,
    
    -- Vector embedding (768 dimensions for bge-base-en-v1.5)
    embedding vector(768),
    
    -- Timestamps
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Create index on embedding for faster similarity search
CREATE INDEX IF NOT EXISTS documents_embedding_idx ON documents 
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);

-- Create index on created_at for sorting
CREATE INDEX IF NOT EXISTS documents_created_at_idx ON documents (created_at DESC);

-- Create index on status for filtering
CREATE INDEX IF NOT EXISTS documents_status_idx ON documents (status);

-- Create index on client_category for filtering
CREATE INDEX IF NOT EXISTS documents_client_category_idx ON documents (client_category);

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
    client_category,
    status,
    created_at,
    updated_at
FROM documents
ORDER BY created_at DESC;


