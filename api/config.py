import os
from dotenv import load_dotenv

load_dotenv()


class Settings:
    # API Configuration
    API_TITLE = "Quantum PDF Metadata Extractor"
    API_VERSION = "2.0.0"
    PORT = int(os.getenv("PORT", "8000"))
    
    # CORS Configuration
    CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
    
    # Gemini Configuration
    GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")
    GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    
    # Image Processing Configuration
    MAX_IMAGE_SIDE_PX = 1600
    PDF_DPI = 200
    MAX_PAGES_TO_PROCESS = 2
    
    # Company Categories
    COMPANY_CATEGORIES = [
        "FMCG", "Automotive", "Hospitality", "NGO", "Technology",
        "Finance", "Healthcare", "Retail", "Energy", "Telecom"
    ]


settings = Settings()
