#!/usr/bin/env python3
"""
Development startup script for the Quantum PDF Metadata Extractor API.
Run this from the api directory for development.
"""

import os
import sys
import uvicorn

# Add parent directory to path so we can import the api package
parent_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, parent_dir)

if __name__ == "__main__":
    from api.config import settings
    
    print(f"Starting {settings.API_TITLE} v{settings.API_VERSION}")
    print(f"Server will be available at: http://localhost:{settings.PORT}")
    
    uvicorn.run(
        "api.index:app",
        host="localhost",
        port=settings.PORT,
        reload=True,
        limit_max_requests=1000,  # Allow more concurrent requests
        timeout_keep_alive=75,  # Keep-alive timeout: 75 seconds (for large file uploads)
    )
