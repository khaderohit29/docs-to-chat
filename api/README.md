

## Project Structure

```
api/
├── index.py              # Main FastAPI application and routes
├── config.py             # Configuration settings
├── models.py             # Pydantic models
├── services/             # Business logic services
│   ├── __init__.py
│   ├── pdf_service.py    # PDF processing service
│   └── gemini_service.py # Gemini AI integration
├── utils/                # Utility functions
│   ├── __init__.py
│   └── image_utils.py    # Image processing utilities
└── requirements.txt      # Dependencies
```

## Key Features

- **Clean Architecture**: Separated concerns with services, models, and utilities
- **Production Ready**: Proper error handling and configuration management
- **Extensible**: Easy to add new endpoints and services
- **Type Safe**: Full type hints with Pydantic models

## API Endpoints

- `GET /` - API information
- `GET /health` - Health check
- `POST /extract-metadata` - Extract metadata from PDF

## Configuration

Set the following environment variables:

- `GOOGLE_API_KEY` - Your Google AI API key
- `GEMINI_MODEL` - Gemini model to use (default: gemini-2.5-flash)
- `CORS_ORIGINS` - Allowed CORS origins (comma-separated)
- `PORT` - Server port (default: 8000)

## Running the Application

### Option 1: From root directory (Recommended)
```bash
# Install dependencies
pip install -r requirements.txt

# Run from quantum root directory
python start_api.py
```

### Option 2: From api directory
```bash
# Install dependencies
pip install -r requirements.txt

# Run from api directory
python run.py
```

### Option 3: Using uvicorn with proper module path
```bash
# From quantum root directory
uvicorn api.index:app --reload --host 0.0.0.0 --port 8000
```

### Option 4: As a module
```bash
# From quantum root directory
python -m api.index
```

## Adding New Endpoints

To add new endpoints, simply add them to `index.py`:

```python
@app.post("/new-endpoint")
async def new_endpoint():
    # Your endpoint logic here
    pass
```

