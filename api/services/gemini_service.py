import os
import json
from typing import Optional
from google import genai
from google.genai import types

from ..config import settings
from ..models import Metadata


def ensure_gemini_client():
    """Initialize and return Gemini client with proper error handling."""
    api_key = settings.GOOGLE_API_KEY
    if not api_key:
        raise RuntimeError(
            "GOOGLE_API_KEY environment variable is not set. "
            "Get your API key from: https://aistudio.google.com/app/apikey"
        )
    
    try:
        client = genai.Client(api_key=api_key)
        return client
    except Exception as e:
        raise RuntimeError(f"Failed to initialize Gemini client: {e}")


def create_gemini_schema():
    """Create a Gemini-compatible schema for metadata extraction."""
    return {
        "type": "object",
        "properties": {
            "title": {
                "type": "string",
                "nullable": True,
                "description": "Main document/report title or prominent heading"
            },
            "region": {
                "type": "string", 
                "nullable": True,
                "description": "Country, market, or geographical region mentioned"
            },
            "year": {
                "type": "string",
                "nullable": True, 
                "description": "Four-digit year if clearly visible"
            },
            "company_name": {
                "type": "string",
                "nullable": True,
                "description": "Primary company or organization name"
            },
            "company_category": {
                "type": "string",
                "nullable": True,
                "enum": settings.COMPANY_CATEGORIES,
                "description": "Derived company category from the allowed list"
            }
        },
        "required": []
    }


def extract_metadata_with_gemini(images, temp_paths: list) -> tuple[Metadata, Optional[str]]:
    """Extract metadata from images using Gemini with structured output."""
    if not images:
        return Metadata(), "No images provided for metadata extraction"
    
    try:
        client = ensure_gemini_client()
    except Exception as e:
        return Metadata(), str(e)
    
    try:
        contents = [
            """You are an expert analyst. Analyze the provided page images from a business/report PDF.
            Extract the following metadata and return it as JSON matching the provided schema exactly:
            
            - title: Main document/report title or prominent heading (string or null)
            - region: Country, market, or geographical region mentioned (string or null)
            - year: Four-digit year if clearly visible (string or null)
            - company_name: Primary company or organization name (string or null)
            - company_category: One of [FMCG, Automotive, Hospitality, NGO, Technology, Finance, Healthcare, Retail, Energy, Telecom] or null
            
            Rules:
            - If information is not clearly visible, set the field to null
            - Be precise and only extract what you can clearly see
            - Prioritize the most prominent/important information
            - Return valid JSON with the exact field names specified
            - Use null (not \"null\" string) for missing values"""
        ]
        
        for i, temp_path in enumerate(temp_paths):
            try:
                with open(temp_path, 'rb') as f:
                    img_bytes = f.read()
                
                contents.extend([
                    f"Image {i + 1}:", 
                    types.Part.from_bytes(
                        data=img_bytes,
                        mime_type='image/png'
                    )
                ])
            except Exception as e:
                return Metadata(), f"Failed to read image {i + 1}: {str(e)}"
        
        response = client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=contents,
            config={
                'response_mime_type': 'application/json',
                'response_schema': create_gemini_schema(),
            }
        )
        
        if response.text:
            try:
                json_data = response.text
                if isinstance(json_data, str):
                    parsed_data = json.loads(json_data)
                else:
                    parsed_data = json_data
                
                return Metadata(**parsed_data), None
            except Exception as e:
                return Metadata(), f"Failed to parse Gemini response: {e}"
        
        candidates = getattr(response, "candidates", [])
        for candidate in candidates:
            content = getattr(candidate, "content", None)
            if content:
                parts = getattr(content, "parts", [])
                for part in parts:
                    part_text = getattr(part, "text", "")
                    if part_text:
                        try:
                            parsed_data = json.loads(part_text)
                            return Metadata(**parsed_data), None
                        except Exception as e:
                            return Metadata(), f"Failed to parse JSON from candidate: {e}"
        
        return Metadata(), "No valid JSON response received from Gemini"
        
    except Exception as e:
        return Metadata(), f"Gemini API error: {str(e)}"
