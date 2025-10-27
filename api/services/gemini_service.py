import os
import re
import json
import logging
from typing import Optional, List, Tuple, Dict, Any
from google import genai
from google.genai import types

from ..config import settings
from ..models import Metadata, JargonReplacement

logger = logging.getLogger(__name__)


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


def extract_metadata_from_text(text: str, max_chars: int = 8000) -> tuple[Metadata, Optional[str]]:
    """
    Extract metadata from text using Gemini with structured output.
    Used for text-based documents (DOCX, XLSX, TXT).
    
    Args:
        text: Extracted text from document
        max_chars: Maximum characters to send to Gemini (truncate if longer)
    
    Returns:
        Tuple of (Metadata object, error message if any)
    """
    if not text or not text.strip():
        return Metadata(), "No text provided for metadata extraction"
    
    try:
        client = ensure_gemini_client()
    except Exception as e:
        return Metadata(), str(e)
    
    try:
        # Truncate text if too long (keep beginning which usually has important info)
        truncated_text = text[:max_chars] if len(text) > max_chars else text
        
        prompt = f"""You are an expert analyst. Analyze the provided text from a business document.
Extract the following metadata and return it as JSON matching the provided schema exactly:

- title: Main document/report title or prominent heading (string or null)
- region: Country, market, or geographical region mentioned (string or null)  
- year: Four-digit year if clearly visible (string or null)
- company_name: Primary company or organization name (string or null)
- company_category: One of [FMCG, Automotive, Hospitality, NGO, Technology, Finance, Healthcare, Retail, Energy, Telecom] or null

Rules:
- If information is not clearly present in the text, set the field to null
- Be precise and only extract what you can clearly identify
- Prioritize the most prominent/important information from headers and beginning
- Return valid JSON with the exact field names specified
- Use null (not "null" string) for missing values

Document Text:
{truncated_text}"""
        
        response = client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=prompt,
            config={
                'response_mime_type': 'application/json',
                'response_schema': create_gemini_schema(),
                'temperature': 0.1,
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


def replace_jargons_with_regex(content: str, jargons: List[JargonReplacement]) -> Tuple[str, List[Dict[str, Any]]]:
    """
    Replace company-specific jargons using exact regex-based string replacement.
    
    Args:
        content: The text content to process
        jargons: List of jargon-replacement pairs
        
    Returns:
        Tuple of (processed_content, list of replacement statistics)
    """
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
                
                # Case-insensitive replacement using regex
                pattern = re.compile(re.escape(original_jargon), re.IGNORECASE)
                processed_content = pattern.sub(replacement, processed_content)
                
                jargon_replacements_made.append({
                    'jargon': original_jargon,
                    'replacement': replacement,
                    'count': count_before
                })
                
                print(f"  ✓ Replaced '{original_jargon}' → '{replacement}' ({count_before} times)")
    
    print(f"🔧 Jargon pre-processing complete. {len(jargon_replacements_made)} terms processed.")
    return processed_content, jargon_replacements_made


def anonymize_content(content: str, client_category: Optional[str] = None, jargons: List[JargonReplacement] = [], document_description: Optional[str] = None) -> Tuple[str, str]:
    """
    Anonymize and restructure content using LLM.
    First applies regex-based jargon replacement, then uses LLM for anonymization and restructuring.
    
    Args:
        content: The text content to anonymize
        client_category: The category to replace company names with (e.g., "Technology Company")
        jargons: List of jargon-replacement pairs
        document_description: Optional description to provide context for better anonymization
        
    Returns:
        Tuple of (anonymized_content, error_message)
    """
    try:
        # Step 1: Apply regex-based jargon replacement
        processed_content, jargon_stats = replace_jargons_with_regex(content, jargons)
        
        # Step 2: Use LLM for anonymization and restructuring
        client = ensure_gemini_client()
        
        # Build category context
        category_context = ""
        if client_category:
            category_context = f"\n- Replace all company names with: '{client_category}'"
        
        # Build document context
        doc_context = ""
        if document_description:
            doc_context = f"\n\nDocument Context:\n{document_description}"
        
        prompt = f"""You are an expert document editor. Your task is to anonymize and restructure the provided text for hierarchical chunking.

**CRITICAL RULES:**
- DO NOT change, rewrite, remove, summarize, or paraphrase ANY content
- Preserve ALL original text EXACTLY as written (word-for-word, sentence-by-sentence)
- ONLY add hierarchical structure and anonymize PII
- Every single sentence from the original must appear in your output

**Task 1: Anonymization (ONLY Changes Allowed)**
Replace personally identifiable information (PII) with appropriate placeholders:
- Person names → Generic roles (e.g., "Senior Executive", "Project Manager", "Analyst", "Employee A")
- Email addresses → "email@company.com"
- Phone numbers → "+XX XXX XXX XXXX"{category_context}
- Other PII → Appropriate generic placeholders

**Task 2: Hierarchical Restructuring (Structure ONLY, ZERO Content Changes)**

Create a clear document hierarchy optimized for hierarchical chunking:

1. **Add a Document Title (# Level 1 Heading)**
   - Create ONE main title that describes the entire document
   - Place it at the very top

2. **Create Main Sections (## Level 2 Headings)**
   - Identify major topics/themes in the content
   - Add ## headings for each main section
   - Examples: "## Executive Summary", "## Project Overview", "## Financial Analysis"

3. **Create Subsections (### Level 3 Headings)**
   - Within each main section, identify sub-topics
   - Add ### headings for logical subsections
   - Examples: "### Budget Breakdown", "### Timeline", "### Risk Factors"

4. **Create Sub-subsections if needed (#### Level 4 Headings)**
   - For complex sections, add deeper hierarchy
   - Use #### for detailed breakdowns

5. **Content Organization Rules:**
   - Place ALL related content directly under the most appropriate heading
   - Group sentences and paragraphs by topic/theme under their heading
   - Maintain logical flow from general to specific
   - Each section should be self-contained with its relevant content
   - Add blank lines between sections for clarity
   - **CRITICAL:** Move every sentence to its most relevant heading - don't leave any content orphaned

6. **What You CAN Do:**
   - Add hierarchical headings (#, ##, ###, ####)
   - Reorder content to group related information together
   - Add paragraph breaks for readability
   - Group related sentences under appropriate headings

7. **What You CANNOT Do:**
   - Change any words, phrases, or sentences
   - Remove or summarize any content
   - Rewrite or paraphrase anything
   - Add new content or explanations
   - Change the meaning or tone{doc_context}

**Goal:**
Create a well-structured hierarchical document where:
- Content is organized into clear sections and subsections
- Each heading has all its relevant content grouped underneath
- The structure enables effective hierarchical chunking
- Every word from the original text is preserved exactly

**Text to Process:**

{processed_content}

**Output:**
Return ONLY the anonymized and restructured markdown text. No explanations, no comments, just the restructured document."""

        print(f"Sending to LLM for anonymization and restructuring...")
        
        # Generate content using Gemini
        response = client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=0.1,  
            )
        )
        
        if response and response.text:
            anonymized_content = response.text.strip()
            print(f"✅ Anonymization and restructuring complete. Jargon replacements: {len(jargon_stats)}")
            return anonymized_content, ""
        
        # Fallback to candidates approach
        if response and response.candidates:
            candidate = response.candidates[0]
            if candidate.content and candidate.content.parts:
                anonymized_content = candidate.content.parts[0].text.strip()
                print(f"✅ Anonymization and restructuring complete. Jargon replacements: {len(jargon_stats)}")
                return anonymized_content, ""
        
        return processed_content, "No valid response received from Gemini"
        
    except Exception as e:
        return content, f"Anonymization error: {str(e)}"


def analyze_single_page(image_path: str, page_number: int) -> Tuple[str, Optional[str]]:
    """
    Generate a detailed description of a single PDF page using Gemini vision.
    
    Args:
        image_path: Path to the image file to analyze
        page_number: Page number for context
        
    Returns:
        Tuple of (description, error_message)
    """
    if not image_path or not os.path.exists(image_path):
        return "", f"Image file not found: {image_path}"
    
    try:
        client = ensure_gemini_client()
    except Exception as e:
        return "", str(e)
    
    try:
        # Read the image file
        with open(image_path, 'rb') as f:
            img_bytes = f.read()
        
        # Validate image size
        if len(img_bytes) == 0:
            return "", f"Page {page_number}: Empty image file"
        if len(img_bytes) > 20 * 1024 * 1024:  # 20MB limit
            return "", f"Page {page_number}: Image file too large ({len(img_bytes)} bytes)"
        
        contents = [
            """
**Role:** Expert OCR Transcription Agent

Your task is to transcribe the content from image pages with the highest possible accuracy.

## Core Principles

* **Exact Transcription:** Retain all text *exactly* as it appears. Do not paraphrase, summarize, or omit any content.
* **Preserve Formatting:** Maintain original formatting like bolding, italics, and lists where possible.
* **Completeness:** Extract and transcribe all available information from the image.
* **Continuity Awareness:** Each image may represent a *part of a multi-page document*. The content from one image may continue seamlessly into the next.

  * Treat each image as part of an ordered sequence.
  * Ensure headings, paragraphs, lists, and tables flow logically across images.
  * Do **not** repeat or restart sections unless clearly indicated in the image.
  * Use transitional notes like `(continued)` or `(continued from previous page)` when the content visibly carries over.

## Content-Specific Instructions

### Text

* Transcribe all standard text verbatim.
* Use Markdown headings beginning at level 2 (##) and using lower levels as needed.

### Tables

* Recreate tables using structured Markdown table syntax.
* If you see a table, you should create a table in the output.

### Images & Figures

* **Only describe informational images** such as:
  * Graphs (bar charts, line graphs, pie charts, etc.)
  * Infographics containing data or key information
  * Technical diagrams or flowcharts that cannot be easily represented in Mermaid
  * Data visualizations or scientific illustrations with informational content
* For these informational images, provide a concise, one-sentence description of the key information they convey.
* Prefix the description with `Image Description:`.
* **Do NOT generate descriptions for:**
  * Normal photographs or illustrations
  * Decorative images or visual elements
  * Generic stock photos or icons
  * Images with no relevant or informational content

### Charts & Diagrams

* For simple charts and diagrams, transcribe them using `Mermaid` syntax when possible.
* Enclose the Mermaid code in a ```mermaid code block.
* If a chart is too complex for Mermaid, provide a detailed description instead (follow the Images & Figures guidelines above).

## Output Format

Return clean, properly formatted content without any wrapper code blocks. Structure your output clearly using Markdown for headings, tables, and formatting. Ensure the content is consistent and continuous across image pages.
""",
            
            types.Part.from_bytes(
                data=img_bytes,
                mime_type='image/png'
            )
        ]
        
        print(f"Analyzing page {page_number} individually...")
        
        # Try with retry for temporary API failures
        max_retries = 2
        for attempt in range(max_retries + 1):
            try:
                response = client.models.generate_content(
                    model=settings.GEMINI_MODEL,
                    contents=contents,
                    config=types.GenerateContentConfig(
                        temperature=0.3,
                        max_output_tokens=1500,  # Increased for detailed analysis
                    )
                )
                break  # Success, exit retry loop
            except Exception as api_error:
                print(f"⚠️ Page {page_number} API attempt {attempt + 1} failed: {api_error}")
                if attempt == max_retries:
                    return "", f"Page {page_number}: API failed after {max_retries + 1} attempts: {str(api_error)}"
                import time
                time.sleep(1)  # Brief delay before retry
        
        # Debug: Print response summary
        print(f"🔍 DEBUG Page {page_number} - Response type: {type(response)}")
        
        if not response:
            return "", f"Page {page_number}: No response from Gemini API"
        
        # First try: Direct text access (most common)
        if hasattr(response, 'text') and response.text:
            description = response.text.strip()
            print(f"✅ Page {page_number} analysis completed via response.text ({len(description)} characters)")
            return description, None
        
        # Second try: Candidates structure
        if hasattr(response, 'candidates') and response.candidates and len(response.candidates) > 0:
            candidate = response.candidates[0]
            
            # Check if response was blocked or had issues
            if hasattr(candidate, 'finish_reason'):
                finish_reason = candidate.finish_reason
                print(f"🔍 DEBUG Page {page_number} - Finish reason: {finish_reason}")
                
                if finish_reason == 'SAFETY':
                    return "", f"Page {page_number}: Content blocked by safety filters"
                elif finish_reason == 'RECITATION':
                    return "", f"Page {page_number}: Content blocked due to recitation concerns"
                elif finish_reason == 'MAX_TOKENS':
                    print(f"⚠️ Page {page_number}: Response may be truncated due to token limit")
                elif finish_reason not in ['STOP', None]:
                    return "", f"Page {page_number}: Generation stopped with reason: {finish_reason}"
            
            # Extract text from candidate content
            if hasattr(candidate, 'content') and candidate.content:
                if hasattr(candidate.content, 'parts') and candidate.content.parts:
                    text_parts = []
                    for part in candidate.content.parts:
                        if hasattr(part, 'text') and part.text:
                            text_parts.append(part.text.strip())
                    
                    if text_parts:
                        description = " ".join(text_parts).strip()
                        print(f"✅ Page {page_number} analysis completed via candidates ({len(description)} characters)")
                        return description, None
        
        # If we get here, no valid content was found
        print(f"🔍 DEBUG Page {page_number} - Full response: {response}")
        return "", f"Page {page_number}: No text content found in response"
        
    except Exception as e:
        print(f"❌ Error analyzing page {page_number}: {e}")
        return "", f"Page {page_number} analysis error: {str(e)}"


def summarize_document_from_images( image_paths: list) -> Tuple[str, Optional[str]]:
    """
    Generate a comprehensive description/summary of the document using Gemini vision.
    
    Args:
        images: List of PIL Image objects from PDF pages (can be empty if using image_paths)
        image_paths: List of image file paths to analyze
        
    Returns:
        Tuple of (description, error_message)
    """
    if not image_paths:
        return "", "No image paths provided for document description"
    
    try:
        client = ensure_gemini_client()
    except Exception as e:
        return "", str(e)
    
    try:
        contents = [
            f"""Analyze these {len(image_paths)} document page images and provide a comprehensive 2-3 paragraph description covering:

1. Document type and main purpose
2. Key topics, industry focus, and target audience  
3. Main findings/insights from visual content (charts, data, conclusions)
4. Geographic scope and time period (if visible)
5. Document structure and organization
6. Key recommendations or conclusions (if present)

Write a clear, business-focused summary that captures the document's complete essence and key insights from all pages."""
        ]
        # Add each image to the contents
        for i, image_path in enumerate(image_paths):
            try:
                with open(image_path, 'rb') as f:
                    img_bytes = f.read()
                
                contents.extend([
                    f"Page {i + 1}:", 
                    types.Part.from_bytes(
                        data=img_bytes,
                        mime_type='image/png'
                    )
                ])
            except Exception as e:
                return "", f"Failed to read image {i + 1}: {str(e)}"

        print(f"🤖 Generating document description from {len(image_paths)} page images (comprehensive analysis)...")
        
        response = client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=contents,
            config=types.GenerateContentConfig(
                temperature=0.3,
                max_output_tokens=2048,  # Increased from 1024 to allow longer descriptions
            )
        )
        
        if response:
            print(f"🔍 Debug - Response object: {type(response)}")
            print(f"🔍 Debug - Response text: {getattr(response, 'text', 'No text attr')}")
            
            # Check finish reason first
            if hasattr(response, 'candidates') and response.candidates:
                candidate = response.candidates[0]
                finish_reason = getattr(candidate, 'finish_reason', None)
                print(f"🔍 Debug - Finish reason: {finish_reason}")
                
                if finish_reason == 'MAX_TOKENS':
                    print("⚠️  Response was truncated due to token limit")
                
                elif finish_reason == 'SAFETY':
                    return "", "Response blocked due to safety filters"
                elif finish_reason == 'RECITATION':
                    return "", "Response blocked due to recitation concerns"
            
            # Try getting text directly first
            if hasattr(response, 'text') and response.text:
                description = response.text.strip()
                print(f"✅ Document description generated from response.text ({len(description)} characters)")
                return description, None
            
            # Fallback to candidates approach
            if hasattr(response, 'candidates') and response.candidates:
                candidate = response.candidates[0]
                print(f"🔍 Debug - Candidate: {type(candidate)}")
                if hasattr(candidate, 'content') and candidate.content:
                    content = candidate.content
                    print(f"🔍 Debug - Content: {type(content)}")
                    if hasattr(content, 'parts') and content.parts:
                        print(f"🔍 Debug - Found {len(content.parts)} parts")
                        
                        # Collect text from all parts
                        text_parts = []
                        for i, part in enumerate(content.parts):
                            print(f"🔍 Debug - Part {i}: {type(part)}")
                            if hasattr(part, 'text') and part.text:
                                text_parts.append(part.text.strip())
                                print(f"🔍 Debug - Part {i} text: {len(part.text)} characters")
                        
                        if text_parts:
                            description = " ".join(text_parts).strip()
                            print(f"✅ Document description generated from {len(text_parts)} parts ({len(description)} characters)")
                            return description, None
        
        print("🔍 Debug - No valid response structure found")
        print(f"🔍 Debug - Response: {response}")
        return "", "No valid response received from Gemini for document description"
        
    except Exception as e:
        print(f"❌ Error generating document description: {e}")
        return "", f"Document description error: {str(e)}"


def generate_rag_response(query: str, chunks: List[Dict[str, Any]], max_chunks: int = 5) -> Tuple[str, Optional[str]]:
    """
    Generate a RAG (Retrieval-Augmented Generation) response using Gemini.
    
    Args:
        query: User's search query
        chunks: List of relevant document chunks with metadata
        max_chunks: Maximum number of chunks to include in context
        
    Returns:
        Tuple of (generated_response, error_message)
    """
    if not chunks:
        return "No relevant documents found to answer your query.", None
    
    try:
        client = ensure_gemini_client()
    except Exception as e:
        return "", str(e)
    
    try:
        # Prepare context from top chunks
        context_parts = []
        for i, chunk in enumerate(chunks[:max_chunks]):
            doc_name = chunk.get('file_name', 'Unknown Document')
            chunk_text = chunk.get('enriched_text', chunk.get('chunk_text', ''))
            similarity = chunk.get('similarity_score', 0)
            
            context_parts.append(
                f"[Document {i+1}: {doc_name} (Relevance: {similarity:.2%})]\n{chunk_text}\n"
            )
        
        context = "\n---\n".join(context_parts)
        
        prompt = f"""You are a knowledgeable research assistant with access to relevant document context.

**User Query:**
{query}

**Document Context:**
{context}

**Instructions:**

Answer the user's query directly based on the provided document context. 

- If the user is greeting you (e.g., "hi", "hello"), respond warmly and briefly offer to help with their questions
- Provide comprehensive, well-structured answers using information from the documents
- Write in a natural, conversational tone as if you're directly familiar with the content
- Do NOT cite document numbers or use phrases like "According to Document 1" or "Based on the provided context"
- Simply present the information clearly and directly
- If information is incomplete or missing from the documents, acknowledge it naturally
- When multiple perspectives exist, explain them without explicitly referencing different sources

**Your Response:**"""

        logger.info(f"Generating RAG response for query: {query[:100]}...")
        
        response = client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=0.2,  # Low temperature for factual responses
                max_output_tokens=2048,
            )
        )
        
        if response and response.text:
            answer = response.text.strip()
            logger.info(f"RAG response generated ({len(answer)} characters)")
            return answer, None
        
        # Fallback to candidates approach
        if hasattr(response, 'candidates') and response.candidates:
            candidate = response.candidates[0]
            if hasattr(candidate, 'content') and candidate.content:
                if hasattr(candidate.content, 'parts') and candidate.content.parts:
                    text_parts = []
                    for part in candidate.content.parts:
                        if hasattr(part, 'text') and part.text:
                            text_parts.append(part.text.strip())
                    
                    if text_parts:
                        answer = " ".join(text_parts).strip()
                        logger.info(f"RAG response generated from candidates ({len(answer)} characters)")
                        return answer, None
        
        return "", "No valid response received from Gemini for RAG query"
        
    except Exception as e:
        logger.error(f"Error generating RAG response: {e}")
        return "", f"RAG generation error: {str(e)}"

