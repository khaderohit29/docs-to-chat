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
    embedding vector(1536),
    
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

-- Create metadata_options table for dynamic metadata management
CREATE TABLE IF NOT EXISTS metadata_options (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category VARCHAR(50) NOT NULL,  -- 'client_category', 'consumer_segment', 'methodology', 'study_type', 'misc_tag'
    value VARCHAR(200) NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    
    -- Unique constraint: one value per category
    UNIQUE(category, value)
);

-- Create index on category for faster filtering
CREATE INDEX IF NOT EXISTS metadata_options_category_idx ON metadata_options (category);
CREATE INDEX IF NOT EXISTS metadata_options_active_idx ON metadata_options (is_active);

-- Trigger to automatically update updated_at for metadata_options
CREATE TRIGGER update_metadata_options_updated_at 
    BEFORE UPDATE ON metadata_options 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Insert default metadata options
INSERT INTO metadata_options (category, value) VALUES
-- Client Categories
('client_category', 'FMCG'),
('client_category', 'Automotive'),
('client_category', 'Hospitality'),
('client_category', 'NGO'),
('client_category', 'Technology'),
('client_category', 'Finance'),
('client_category', 'Healthcare'),
('client_category', 'Retail'),
('client_category', 'Energy'),
('client_category', 'Telecom'),

-- Consumer Segments
('consumer_segment', 'Senior'),
('consumer_segment', 'Gen Z'),
('consumer_segment', 'HB (high-builder)'),

-- Research Methodologies
('methodology', 'Semiotic Analysis'),
('methodology', 'IDIs'),
('methodology', 'Quantitative Survey'),

-- Study Types
('study_type', 'Innovation Study'),
('study_type', 'Consumer Research Study'),
('study_type', 'Strategic Report'),

-- Miscellaneous Tags
('misc_tag', 'Award-winning'),
('misc_tag', 'Exploratory Study'),
('misc_tag', 'New Methodology')

ON CONFLICT (category, value) DO NOTHING;


