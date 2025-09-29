import os
import json
from typing import Optional, List, Tuple
from google import genai
from google.genai import types

from ..config import settings
from ..models import Metadata, JargonReplacement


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


def anonymize_content(content: str, client_category: Optional[str] = None, jargons: List[JargonReplacement] = []) -> Tuple[str, str]:
    """
    Anonymize content by replacing personal details and company-specific jargons.
    
    Args:
        content: The text content to anonymize
        client_category: The category to replace company names with (e.g., "Technology Company")
        jargons: List of jargon-replacement pairs
        
    Returns:
        Tuple of (anonymized_content, error_message)
    """
    try:
        # Step 1: Do exact string replacement for jargons FIRST
        processed_content = content
        jargon_replacements_made = []
        
        if jargons:
            print(f"🔧 Pre-processing {len(jargons)} jargon replacements...")
            for jargon in jargons:
                if jargon.jargon.strip() and jargon.replacement.strip():
                    original_jargon = jargon.jargon.strip()
                    replacement = jargon.replacement.strip()
                    
                    # Count occurrences before replacement
                    count_before = processed_content.count(original_jargon)
                    
                    # Perform case-insensitive replacement
                    import re
                    pattern = re.compile(re.escape(original_jargon), re.IGNORECASE)
                    processed_content = pattern.sub(replacement, processed_content)
                    
                    # Count occurrences after replacement
                    count_after = processed_content.count(replacement)
                    replacements_made = count_before
                    
                    jargon_replacements_made.append({
                        'jargon': original_jargon,
                        'replacement': replacement,
                        'count': replacements_made
                    })
                    
                    print(f"  ✓ Replaced '{original_jargon}' → '{replacement}' ({replacements_made} times)")
        
        print(f"🔧 Jargon pre-processing complete. {len(jargon_replacements_made)} terms processed.")
        
        # Step 2: Use LLM for other anonymization tasks
        client = ensure_gemini_client()
        
        # Build the prompt (no jargon instructions since we already did exact replacement)
        prompt = f"""You are an expert at anonymizing business documents while preserving their meaning and structure. 

Please anonymize the following content by:

1. Replace any personal names (first names, last names, full names) with generic placeholders like "John Smith", "Jane Doe", etc.
2. Replace any specific company names with the category: "{client_category or 'Company'}"
3. Replace any specific product names with generic terms like "Product A", "Service B", etc.
4. Replace any specific locations (addresses, building names) with generic terms like "Company Headquarters", "Main Office", etc.
5. Replace any specific dates with relative terms like "recently", "last quarter", etc. (keep the year if it's important for context)
6. Replace any specific financial figures with generic terms like "significant amount", "substantial investment", etc.
7. Replace any specific project names with generic terms like "Project Alpha", "Initiative Beta", etc.

IMPORTANT RULES:
- Preserve the original structure, formatting, and meaning of the document
- Keep all technical terms and industry jargon that are not company-specific
- Maintain the professional tone and style
- Do not add any explanations or notes about the anonymization
- Return only the anonymized content

Content to anonymize:
{processed_content}"""

        print(f"🤖 Sending to LLM for additional anonymization...")
        
        # Generate content using Gemini
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=0.1,  # Low temperature for consistent results
                max_output_tokens=8192,
            )
        )
        
        if response and response.candidates:
            candidate = response.candidates[0]
            if candidate.content and candidate.content.parts:
                anonymized_content = candidate.content.parts[0].text.strip()
                print(f"✅ Anonymization complete. Jargon replacements: {jargon_replacements_made}")
                return anonymized_content, ""
        
        return processed_content, "No valid response received from Gemini"
        
    except Exception as e:
        return content, f"Anonymization error: {str(e)}"