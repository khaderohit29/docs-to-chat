#!/usr/bin/env python3
"""
Startup script for the Quantum PDF Metadata Extractor API.
Run this from the quantum root directory.
"""

import uvicorn

if __name__ == "__main__":
    from api.config import settings
    
    print(f"Starting {settings.API_TITLE} v{settings.API_VERSION}")
    print(f"Server will be available at: http://localhost:{settings.PORT}")
    
    uvicorn.run(
        "api.index:app",
        host="localhost",
        port=settings.PORT,
        reload=True
    )
