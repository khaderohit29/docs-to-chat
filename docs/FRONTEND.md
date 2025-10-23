# Frontend Documentation

## Technology Stack

- **Framework**: Next.js 15 (App Router)
- **React**: 19.1.0
- **TypeScript**: 5.x
- **Styling**: TailwindCSS 4.x
- **UI Components**: Radix UI + shadcn/ui
- **State Management**: TanStack Query 5.x
- **Icons**: Lucide React

## Project Structure

```
app/
├── layout.tsx           # Root layout with providers
├── page.tsx             # Landing page
├── providers.tsx        # Query client provider
├── globals.css          # Global styles
├── chat/
│   ├── page.tsx        # Chat interface route
│   └── hooks.ts        # Chat hooks
└── ingest/
    ├── page.tsx        # Ingestion workflow route
    └── hooks.ts        # Ingestion hooks

components/
├── chat/                # Chat UI components
│   ├── AIAssistantUI.jsx      # Main chat container
│   ├── ChatPane.jsx           # Message display + composer
│   ├── Sidebar.jsx            # Conversation sidebar
│   ├── Header.jsx             # Chat header
│   ├── Message.jsx            # Message bubble
│   ├── Composer.jsx           # Message input
│   └── [other chat components]
├── ingest/              # Ingestion UI components
│   ├── sidebar.tsx            # Progress sidebar
│   ├── activity-log.tsx       # Activity feed
│   ├── description-status.tsx # Description helper
│   ├── api-hooks.ts           # API mutations
│   ├── types.ts               # TypeScript types
│   └── steps/
│       ├── step-upload.tsx    # Step 1: File upload
│       ├── step-metadata.tsx  # Step 2: Metadata form
│       ├── step-jargons.tsx   # Step 3: Jargon mapping
│       └── step-anonymized.tsx # Step 4: Review
└── ui/                  # Shared UI components
    ├── button.tsx
    ├── input.tsx
    ├── card.tsx
    ├── dialog.tsx
    └── [other shadcn components]

lib/
├── api-config.ts        # API client configuration
└── utils.ts             # Utility functions (cn, etc)
```

## Routes

### Landing Page (`/`)

**File**: `app/page.tsx`

Simple landing with two feature cards:
- **Ingest Documents** → `/ingest`
- **Start Chat** → `/chat`

**Features:**
- Responsive grid layout
- Icon-based navigation
- Clean hero section

---

### Ingestion Workflow (`/ingest`)

**File**: `app/ingest/page.tsx`

Multi-step document ingestion wizard.

**Steps:**

1. **Upload** - File selection and upload
   - File type detection (PDF, PPTX, DOCX, XLSX, TXT)
   - Processing method indicator
   - Automatic metadata extraction on upload
   
2. **Metadata** - Review and edit extracted metadata
   - Anonymized title (text input)
   - Year of study (text input)
   - Study region (text input)
   - Client categories (multi-select)
   - Study types (multi-select)
   - Research methodologies (multi-select)
   - Consumer segments (multi-select)
   - Miscellaneous tags (multi-select)

3. **Jargons** - Define jargon replacements
   - Add/remove jargon pairs
   - Original term → replacement term
   - Dynamic form with multiple entries

4. **Review** - Anonymized text and submit
   - View anonymized content
   - Edit if needed
   - Submit to database

**State Management:**
```typescript
const [selectedFile, setSelectedFile] = useState<File | null>(null)
const [form, setForm] = useState<IngestForm>({...})
const [jargons, setJargons] = useState<Jargon[]>([...])
const [documentDescription, setDocumentDescription] = useState("")
const [anonymizedText, setAnonymizedText] = useState("")
const [activity, setActivity] = useState<ActivityEntry[]>([])
```

**API Integration:**
```typescript
useExtractMetadata()    // POST /extract-metadata
useGenerateDescription() // POST /generate-description
useAnonymize()          // POST /anonymize
useSubmitDocument()     // POST /submit-document
```

**Navigation:**
- Step-based routing via query params (`?step=1`)
- Forward/backward navigation
- Progress indicator in sidebar

---

### Chat Interface (`/chat`)

**File**: `app/chat/page.tsx`

AI-powered chat with document search.

**Components:**

1. **Sidebar** - Conversation management
   - Recent conversations
   - Pinned conversations
   - Folders
   - Templates
   - Search conversations

2. **ChatPane** - Message display and input
   - Message history with user/assistant bubbles
   - Streaming responses
   - Search results display
   - Message editing
   - Message resending

3. **Composer** - Message input area
   - Rich text input
   - Send button
   - Template insertion
   - Keyboard shortcuts (Cmd+Enter)

**State Management:**
```typescript
const [conversations, setConversations] = useState([...])
const [selectedId, setSelectedId] = useState(null)
const [templates, setTemplates] = useState([...])
const [folders, setFolders] = useState([...])
```

**Local Storage:**
- Sidebar collapsed state
- Section collapsed states
- Persists across sessions

**Keyboard Shortcuts:**
- `Cmd/Ctrl + N` - New chat
- `/` - Focus search
- `Esc` - Close sidebar

---

## Components

### Ingestion Components

#### `<IngestSidebar />`
Displays step progress and status indicators.

**Props:**
```typescript
{
  steps: Array<{number, label}>
  currentStep: number
  onNavigate: (step: number) => void
  statuses: {
    file: boolean
    description: boolean
    anonymized: boolean
    isUploading: boolean
    isGenerating: boolean
    isProcessing: boolean
  }
}
```

#### `<StepUpload />`
File upload interface with drag-and-drop.

**Props:**
```typescript
{
  selectedFile: File | null
  isUploading: boolean
  progress: number
  fileType: string
  processingMethod: string
  onFileSelected: (file: File | null) => void
  onNext: () => void
  onSkip: () => void
}
```

#### `<StepMetadata />`
Metadata form with multi-select fields.

**Props:**
```typescript
{
  form: IngestForm
  setForm: (form: IngestForm) => void
  onBack: () => void
  onNext: () => void
  isGenerating: boolean
}
```

#### `<StepJargons />`
Dynamic jargon mapping form.

**Props:**
```typescript
{
  jargons: Jargon[]
  setJargons: (jargons: Jargon[]) => void
  onBack: () => void
  onNext: () => void
  isProcessing: boolean
}
```

#### `<StepAnonymized />`
Final review and submission.

**Props:**
```typescript
{
  anonymizedText: string
  setAnonymizedText: (text: string) => void
  form: IngestForm
  jargons: Jargon[]
  hasDescription: boolean
  isProcessing: boolean
  onAnonymize: () => void
  onBack: () => void
  onSubmit: () => void
}
```

#### `<ActivityLog />`
Real-time activity feed.

**Props:**
```typescript
{
  entries: Array<{
    id: string
    kind: "info" | "success" | "error"
    message: string
    createdAt: number
  }>
}
```

---

### Chat Components

#### `<AIAssistantUI />`
Main chat container with sidebar and chat pane.

**State:**
- Conversations list
- Selected conversation
- Templates
- Folders
- Sidebar collapsed state

**Functions:**
- `createNewChat()` - Creates new conversation
- `sendMessage()` - Sends message + adds AI response
- `editMessage()` - Edits existing message
- `togglePin()` - Pins/unpins conversation

#### `<ChatPane />`
Message display and composer.

**Props:**
```typescript
{
  conversation: Conversation | null
  onSend: (content, aiResponse, searchResults) => void
  onEditMessage: (messageId, newContent) => void
  onResendMessage: (messageId) => void
  isThinking: boolean
  onPauseThinking: () => void
}
```

**Features:**
- Auto-scroll to bottom
- Message editing
- Search result cards
- Streaming response animation

#### `<Message />`
Individual message bubble.

**Props:**
```typescript
{
  message: {
    id: string
    role: "user" | "assistant"
    content: string
    createdAt: string
    editedAt?: string
    searchResults?: SearchResult[]
  }
  onEdit: (id, content) => void
  onResend: (id) => void
}
```

**Features:**
- Markdown rendering
- Edit mode
- Timestamp
- Search results display

#### `<Composer />`
Message input with actions.

**Props:**
```typescript
{
  onSend: (content) => void
  disabled: boolean
}
```

**Features:**
- Auto-resize textarea
- Keyboard shortcuts
- Template insertion
- Action buttons

---

## API Hooks

### Ingestion Hooks

Located in `components/ingest/api-hooks.ts`

```typescript
// Extract metadata from file
useExtractMetadata() => useMutation({
  mutationFn: async ({ file }) => {
    const formData = new FormData()
    formData.append('file', file)
    const response = await fetch(`${API_URL}/extract-metadata`, {
      method: 'POST',
      body: formData
    })
    return response.json()
  }
})

// Generate document description
useGenerateDescription() => useMutation({
  mutationFn: async ({ file }) => {
    const formData = new FormData()
    formData.append('file', file)
    const response = await fetch(`${API_URL}/generate-description`, {
      method: 'POST',
      body: formData
    })
    return response.json()
  }
})

// Anonymize content
useAnonymize() => useMutation({
  mutationFn: async (request: AnonymizeRequest) => {
    const response = await fetch(`${API_URL}/anonymize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request)
    })
    return response.json()
  }
})

// Submit document
useSubmitDocument() => useMutation({
  mutationFn: async (request: DocumentSubmitRequest) => {
    const response = await fetch(`${API_URL}/submit-document`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request)
    })
    return response.json()
  }
})
```

### Chat Hooks

Located in `app/chat/hooks.ts`

```typescript
// Search documents
useSearchDocuments() => useMutation({
  mutationFn: async (request: DocumentSearchRequest) => {
    const response = await fetch(`${API_URL}/search-documents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request)
    })
    return response.json()
  }
})
```

---

## Styling

### TailwindCSS Configuration

Custom theme with design tokens:

```javascript
// tailwind.config.js
{
  theme: {
    extend: {
      colors: {
        border: "hsl(var(--border))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        // ... other design tokens
      }
    }
  }
}
```

### Global Styles

Located in `app/globals.css`

- CSS variables for theming
- Dark mode support
- Typography styles
- shadcn/ui base styles

### Component Styling

- Utility-first with Tailwind
- Responsive breakpoints (sm, md, lg, xl)
- Dark mode variants (`dark:`)
- Animation utilities

---

## State Management

### TanStack Query

**Setup** in `app/providers.tsx`:
```typescript
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000, // 1 minute
      retry: 1
    }
  }
})
```

**Benefits:**
- Automatic request deduplication
- Background refetching
- Optimistic updates
- Error handling
- Loading states

### Local State

**React useState** for component-level state:
- Form inputs
- UI toggles
- Temporary data

**LocalStorage** for persistence:
- Sidebar collapsed state
- User preferences

---

## Responsive Design

### Breakpoints

- **Mobile**: < 768px (base styles)
- **Tablet**: 768px - 1024px (md:)
- **Desktop**: > 1024px (lg:)

### Mobile Adaptations

- Collapsible sidebar (overlay)
- Stacked layouts
- Touch-friendly buttons
- Simplified navigation

---

## TypeScript Types

### Ingestion Types

```typescript
interface IngestForm {
  anonymized_title: string
  year_of_study: string
  study_region: string
  status: string
  client_categories: string[]
  study_types: string[]
  research_methodologies: string[]
  consumer_segments: string[]
  miscellaneous_tags: string[]
}

interface Jargon {
  id: string
  jargon: string
  replacement: string
}
```

### Chat Types

```typescript
interface Conversation {
  id: string
  title: string
  updatedAt: string
  messageCount: number
  preview: string
  pinned: boolean
  folder: string
  messages: Message[]
}

interface Message {
  id: string
  role: "user" | "assistant"
  content: string
  createdAt: string
  editedAt?: string
  searchResults?: SearchResult[]
}
```

---

## Best Practices

1. **Use shadcn/ui components** for consistency
2. **TypeScript for type safety** - Avoid `any`
3. **TanStack Query for API calls** - No raw fetch
4. **Responsive design** - Mobile-first approach
5. **Accessibility** - ARIA labels, keyboard navigation
6. **Error handling** - User-friendly error messages
7. **Loading states** - Skeletons, spinners, progress bars

