# Chat Integration with Document Search

This document explains how the chat interface is integrated with the backend document search API.

## Overview

The chat interface now uses the `/search-documents` API endpoint to provide AI-powered responses based on your document database. When a user sends a message, the system:

1. Searches relevant documents using vector similarity
2. Generates an AI response using RAG (Retrieval-Augmented Generation)
3. Displays the response with source citations

## Architecture

### Hook-based Architecture (TanStack Query)

The integration uses a clean, hook-based architecture with TanStack Query for data fetching:

- **`app/chat/hooks.ts`**: Custom hook `useSearchDocuments()` for API communication
- **`components/chat/ChatPane.jsx`**: Uses the hook to search documents
- **`components/chat/Message.jsx`**: Displays AI responses with source citations
- **`components/chat/AIAssistantUI.jsx`**: Manages conversation state

### Data Flow

```
User Input (Composer)
  ↓
ChatPane.onSend()
  ↓
useSearchDocuments() hook
  ↓
POST /search-documents API
  ↓
Response: { ai_response, results[] }
  ↓
AIAssistantUI.sendMessage()
  ↓
Message Component (with sources)
```

## Components

### 1. Custom Hook: `useSearchDocuments()`

Located in `app/chat/hooks.ts`:

```typescript
import { useSearchDocuments } from '@/app/chat/hooks'

const searchDocuments = useSearchDocuments()

const result = await searchDocuments.mutateAsync({
  query: "Your search query",
  limit: 10
})
```

**Request Parameters:**
- `query` (string, required): The search query
- `limit` (number, optional): Max number of results (default: 10)
- `client_categories` (string[], optional): Filter by categories
- `study_types` (string[], optional): Filter by study types
- `year_of_study` (string|number, optional): Filter by year

**Response:**
```typescript
{
  success: boolean
  results: DocumentSearchResult[]
  total: number
  ai_response?: string
  errors?: string[]
}
```

### 2. ChatPane Component

Enhanced to use the search hook:

```jsx
const searchDocuments = useSearchDocuments()

const result = await searchDocuments.mutateAsync({
  query: text,
  limit: 10
})

await onSend?.(
  text, 
  result.ai_response || "I couldn't find relevant information.",
  result.results || []
)
```

### 3. Message Component

Now displays search results as source citations:

- Shows AI response text
- Lists top 3 source documents
- Shows relevance scores
- Displays document snippets

### 4. AIAssistantUI Component

Updated to handle search results in conversation state:

```jsx
function sendMessage(convId, content, aiResponse, searchResults) {
  // Adds searchResults to assistant messages
  const asstMsg = {
    id: ...,
    role: "assistant",
    content: aiResponse,
    searchResults: searchResults || [],
  }
}
```

## Configuration

### Environment Variables

Create a `.env.local` file in the project root:

```bash
NEXT_PUBLIC_API_URL=http://localhost:8000
```

For production, update this to your production API URL.

### API Endpoint

The hook calls:
```
POST ${NEXT_PUBLIC_API_URL}/search-documents
```

Make sure your backend API is running and accessible at this URL.

## Features

### ✅ Implemented

- **Vector Search Integration**: Queries documents using embeddings
- **RAG-based Responses**: AI generates answers from relevant documents
- **Source Citations**: Shows which documents were used
- **Loading States**: "AI is thinking..." indicator
- **Error Handling**: Graceful fallbacks on API errors
- **Clean Architecture**: Hooks-based, maintainable code

### Message Features

- **AI Response Display**: Clean, formatted AI answers
- **Source Panel**: Shows up to 3 source documents
- **Relevance Scores**: Displays similarity percentages
- **Document Metadata**: Title, snippet, and file name

## Usage

1. **Start the backend API**:
   ```bash
   cd api
   python run.py
   ```

2. **Start the frontend**:
   ```bash
   npm run dev
   ```

3. **Chat with AI**:
   - Type your question in the composer
   - AI searches documents and generates response
   - View sources below the AI response

## Customization

### Adjusting Search Parameters

In `components/chat/ChatPane.jsx`, modify the search request:

```jsx
const result = await searchDocuments.mutateAsync({
  query: text,
  limit: 20,  // More results
  client_categories: ['Finance', 'Technology'],  // Filter
})
```

### Styling Source Citations

In `components/chat/Message.jsx`, customize the source display:

```jsx
{!isUser && searchResults && searchResults.length > 0 && (
  <div className="mt-3 pt-3 border-t border-zinc-200 dark:border-zinc-700">
    {/* Customize styling here */}
  </div>
)}
```

### Error Messages

Customize error handling in `ChatPane.jsx`:

```jsx
catch (error) {
  console.error('Search error:', error)
  await onSend?.(text, "Custom error message", [])
}
```

## TypeScript Types

All TypeScript interfaces are defined in `app/chat/hooks.ts`:

- `DocumentSearchRequest`
- `DocumentSearchResponse`
- `DocumentSearchResult`
- `DocumentChunk`

These match the Python models in `api/models.py`.

## Troubleshooting

### API Connection Issues

1. Check `NEXT_PUBLIC_API_URL` is correct
2. Verify backend is running
3. Check CORS settings in backend
4. Inspect browser console for errors

### No Results Returned

1. Verify documents are uploaded to database
2. Check query text is meaningful
3. Test API endpoint directly with curl/Postman
4. Review backend logs

### Source Citations Not Showing

1. Ensure `results` array has data
2. Check `searchResults` prop is passed to Message
3. Verify `!isUser` condition in Message component

## API Reference

### Backend Endpoint

**POST** `/search-documents`

**Request Body:**
```json
{
  "query": "your search query",
  "limit": 10,
  "client_categories": ["category1"],
  "study_types": ["type1"],
  "year_of_study": "2024"
}
```

**Response:**
```json
{
  "success": true,
  "results": [
    {
      "id": "doc-id",
      "file_name": "document.pdf",
      "anonymized_title": "Title",
      "similarity_score": 0.85,
      "snippet": "Relevant text...",
      "matching_chunks": [...]
    }
  ],
  "total": 5,
  "ai_response": "AI generated answer based on documents"
}
```

## Best Practices

1. **Error Handling**: Always handle API errors gracefully
2. **Loading States**: Show feedback during API calls
3. **Type Safety**: Use TypeScript interfaces
4. **Performance**: Limit results with `limit` parameter
5. **UX**: Show source citations for transparency

## Future Enhancements

- [ ] Pagination for search results
- [ ] Expand/collapse source citations
- [ ] Click to view full document
- [ ] Filter UI for search parameters
- [ ] Export conversation with sources
- [ ] Streaming AI responses
- [ ] Query suggestions
- [ ] Search history

