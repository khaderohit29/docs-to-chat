import os
from dotenv import load_dotenv

load_dotenv()

class Settings:
    API_TITLE = "Quantum Document Processor"
    API_VERSION = "3.0.0"
    PORT = int(os.getenv("PORT", "8000"))
    
    # CORS Configuration
    CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
    
    # Neon Database Configuration
    # Neon requires SSL connection - ensure your connection string includes sslmode=require
    DATABASE_URL = os.getenv("DATABASE_URI") or os.getenv("DATABASE_URL")
    
    if not DATABASE_URL:
        raise ValueError(
            "DATABASE_URI must be set in .env file. "
            "Get your Neon connection string from: https://console.neon.tech/"
        )
    
    # Gemini Configuration
    GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")
    GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    
    # Image Processing Configuration
    MAX_IMAGE_SIDE_PX = 1600
    PDF_DPI = 200
    MAX_PAGES_TO_PROCESS = 2
    
    # Embedding Configuration
    EMBEDDING_MODEL = "gemini-embedding-001"
    EMBEDDING_DIMENSION = 1536
    
    # RAG Configuration
    RAG_MAX_OUTPUT_TOKENS = int(os.getenv("RAG_MAX_OUTPUT_TOKENS", "8192"))
    
    # Company Categories
    COMPANY_CATEGORIES = [
        "FMCG", "Automotive", "Hospitality", "NGO", "Technology",
        "Finance", "Healthcare", "Retail", "Energy", "Telecom"
    ]

settings = Settings()
