# Quick Start Guide - Multi-Format Document Processing

## Installation

### Backend Setup

1. **Install Python dependencies:**
```bash
cd api
uv sync
```

This will install the new dependencies:
- `docling` - For text extraction from DOCX, XLSX, TXT files
- `python-pptx` - For PPTX file handling

2. **Verify API is running:**
```bash
cd api
python run.py
```

API should start on http://localhost:8000

### Frontend Setup

No additional dependencies needed. The frontend already has all required packages.

```bash
npm install
npm run dev
```

## Usage Examples

### Uploading Different File Types

#### PDF Files (Image-Based Processing)
1. Select a PDF file
2. Gemini Vision is **automatically enabled** (required)
3. System converts PDF pages to images
4. Gemini analyzes visual content
5. ✅ Best for: Scanned documents, presentations, reports with images

#### Word Documents (Text-Based Processing)
1. Select a DOCX file
2. Gemini is **automatically disabled** (optional)
3. Toggle "Use Gemini AI Enhancement" to enable if needed
4. System extracts text using docling
5. ✅ Best for: Text documents, contracts, reports

#### PowerPoint (Image-Based Processing)
1. Select a PPTX file
2. System attempts image conversion (may require additional setup)
3. **Recommendation:** Export PPTX to PDF for best results
4. ✅ Best for: Presentations with visual content

#### Excel/Text Files (Text-Based Processing)
1. Select XLSX or TXT file
2. Fast text extraction
3. Optional Gemini enhancement available
4. ✅ Best for: Spreadsheets, data files, plain text

## Features

### File Type Detection
The system automatically:
- Detects your file type
- Shows a badge with the file format (PDF, DOCX, etc.)
- Displays the processing method being used
- Sets appropriate defaults for Gemini usage

### Processing Methods

**📸 Image-Based (Gemini Vision)**
- Used for: PDF, PPTX
- Converts documents to images
- AI analyzes visual content
- Best quality for complex documents
- Requires Gemini API

**📄 Text-Based (Docling)**
- Used for: DOCX, XLSX, TXT
- Direct text extraction
- Fast processing
- No API calls needed (if Gemini disabled)
- Optional AI enhancement

### Gemini AI Toggle

For text-based documents, you can toggle Gemini:

**When Gemini is ON:**
- ✅ AI-powered metadata extraction
- ✅ Enhanced document understanding
- ✅ Better anonymization quality
- ⏱️ Slower processing
- 💰 Uses API credits

**When Gemini is OFF:**
- ✅ Fast processing
- ✅ No API costs
- ✅ Simple text extraction
- ⚠️ Basic metadata only
- ⚠️ Heuristic-based extraction

## Workflow

### Step 1: Upload File
```
1. Choose file (PDF, PPTX, DOCX, XLSX, or TXT)
2. System detects file type
3. Processing method is shown
4. For text files, toggle Gemini if needed
5. Click "Next"
```

### Step 2: Review Metadata
```
1. Auto-extracted metadata is pre-filled
2. Generate document description
3. Toggle Gemini (for text files)
4. Review and edit as needed
5. Click "Next"
```

### Step 3: Add Company Jargons
```
1. Add company-specific terms
2. Provide replacements
3. Click "Next" to anonymize
```

### Step 4: Review Anonymized Text
```
1. Review anonymized content
2. Edit if needed
3. Submit
```

## API Usage

### Extract Metadata
```bash
curl -X POST http://localhost:8000/extract-metadata \
  -F "file=@document.docx" \
  -F "use_gemini=false"
```

Response:
```json
{
  "filename": "document.docx",
  "file_type": "docx",
  "processing_method": "text_based",
  "use_gemini": false,
  "metadata": {
    "title": "Document Title",
    "year": "2024",
    ...
  }
}
```

### Generate Description
```bash
curl -X POST http://localhost:8000/generate-description \
  -F "file=@report.pdf" \
  -F "use_gemini=true"
```

Response:
```json
{
  "description": "Full document description...",
  "success": true,
  "file_type": "pdf",
  "processing_method": "image_based",
  "use_gemini": true
}
```

## Tips & Best Practices

### For Best Results

**PDF Documents:**
- ✅ Already in optimal format
- ✅ Gemini Vision handles images and text
- ✅ Works with scanned documents

**PowerPoint Files:**
- ⚠️ Convert to PDF first for best results
- ⚠️ Direct PPTX processing may be limited
- 💡 Use: File → Save As → PDF in PowerPoint

**Word Documents:**
- ✅ Enable Gemini for complex documents
- ✅ Disable Gemini for simple text files
- ✅ Fast processing with docling

**Excel/Text Files:**
- ✅ Very fast processing
- ✅ Best with Gemini disabled
- ✅ Enable Gemini only if needed

### Performance Optimization

**Speed Priority:**
- Use DOCX/XLSX/TXT with Gemini OFF
- Process multiple files in parallel
- Cache results when possible

**Quality Priority:**
- Use PDF format
- Enable Gemini for all operations
- Use high-quality source documents

**Cost Optimization:**
- Disable Gemini for simple text documents
- Use text formats when possible
- Batch similar documents together

## Troubleshooting

### "Unsupported file type" Error
- Check file extension is one of: .pdf, .pptx, .docx, .xlsx, .txt
- Ensure filename includes extension

### PPTX Conversion Issues
- Convert PPTX to PDF first
- Use PowerPoint: File → Save As → PDF
- Or use online converters

### Slow Processing
- For text files, disable Gemini
- Check API rate limits
- Verify network connection

### Poor Metadata Quality
- Enable Gemini for better results
- Use higher quality source documents
- Manually review and edit metadata

## Environment Variables

Required:
```bash
GOOGLE_API_KEY=your_gemini_api_key
```

Optional:
```bash
PORT=8000
CORS_ORIGINS=http://localhost:3000
GEMINI_MODEL=gemini-2.0-flash
```

## Support

### Documentation
- See `IMPLEMENTATION_SUMMARY.md` for technical details
- Check `api/README.md` for API documentation
- Review code comments for implementation details

### Getting Help
1. Check error messages in browser console
2. Review API logs in terminal
3. Verify file format and size
4. Test with sample documents first

## Next Steps

1. ✅ Test with your documents
2. ✅ Experiment with Gemini toggle
3. ✅ Compare processing speeds
4. ✅ Review anonymization quality
5. ✅ Integrate into your workflow

Happy processing! 🚀


