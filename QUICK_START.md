# Quantum - Quick Start Guide

## 🎉 What's New

Your Quantum application has been upgraded with:
- ⚡ **Instant Message Sending** - Optimistic UI for chat
- 🌗 **Theme Switcher** - Light, Dark, and System themes
- 🚀 **Performance Optimizations** - Faster and smoother experience
- ✨ **Beautiful Animations** - Smooth transitions and effects

---

## 🚀 Getting Started

### 1. Start the Backend (Python)

```bash
cd api
# Activate virtual environment
# On Windows:
.venv\Scripts\activate
# On Unix/MacOS:
source .venv/bin/activate

# Run the server
python -m uvicorn api.index:app --reload --host 0.0.0.0 --port 8000
```

Backend will be available at: `http://localhost:8000`

### 2. Start the Frontend (Next.js)

```bash
# In the project root
npm run dev
```

Frontend will be available at: `http://localhost:3000`

---

## 🎨 Using the Theme Switcher

### Location
The theme toggle button (☀️/🌙) is available in:
- Top right corner of the home page
- Header of the chat interface
- Top right corner of the ingest page

### Options
1. **Light** - Bright, clean interface
2. **Dark** - Eye-friendly dark mode
3. **System** - Automatically follows your OS theme preference

### How to Switch
1. Click the theme toggle button
2. Select your preferred theme from the dropdown
3. Theme preference is saved automatically

---

## 💬 Using the Chat (Optimistic UI)

### What's Different?
- Your messages now appear **instantly** when you press send
- No more waiting for the server before seeing your message
- AI responses appear smoothly when ready
- All messages stay perfectly synced with the server

### How it Works
1. Type your message in the chat input
2. Press **Enter** or click **Send**
3. 🎯 Your message appears **immediately**
4. The AI starts thinking (animated indicator)
5. AI response appears when ready with sources

### Features
- ✅ Instant message display
- ✅ Smooth animations
- ✅ Source citations with relevance scores
- ✅ Progress bars for document relevance
- ✅ Hover effects on sources
- ✅ Message editing and resending

---

## 🎯 Key Features

### Chat Interface
- **New Conversations**: Click "New Chat" or press `Cmd/Ctrl + N`
- **Search**: Press `/` to search conversations
- **Message Editing**: Click "Edit" button on user messages
- **Resend Messages**: Click "Resend" to retry failed messages
- **Pause AI**: Click "Pause" while AI is thinking

### Document Ingestion
1. Upload documents (PDF, PPTX, DOCX, XLSX, TXT)
2. Auto-extract metadata
3. Add custom jargon replacements
4. Generate descriptions automatically
5. Anonymize and submit to database

### Search & RAG
- Semantic search across all documents
- AI-generated responses based on your documents
- Source citations with relevance scores
- Filter by categories, study types, and years

---

## ⚙️ Configuration

### Environment Variables

Create a `.env` file in the `api` directory:

```env
# Required
GOOGLE_API_KEY=your_gemini_api_key_here

# Database (adjust as needed)
DATABASE_URL=postgresql://quantum_user:quantum_pass@localhost:5432/quantum

# CORS (adjust for production)
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000

# Optional
GEMINI_MODEL=gemini-2.5-flash
PORT=8000
```

### Frontend API Configuration

The frontend automatically connects to `http://localhost:8000` in development.

For production, set the API URL in your environment variables.

---

## 🎨 Customization

### Themes
The theme system can be extended by modifying:
- `components/theme/theme-provider.tsx` - Core theme logic
- `components/theme/theme-toggle.tsx` - UI component
- `app/globals.css` - Theme color variables

### Animations
Adjust animation timings in:
- `components/chat/Message.jsx` - Message animations
- `components/chat/ChatPane.jsx` - Thinking indicator

---

## 🐛 Troubleshooting

### Theme Not Persisting?
- Check browser's localStorage is enabled
- Clear cache and hard reload (Ctrl+Shift+R)

### Messages Not Appearing?
- Check browser console for errors
- Verify backend is running at `http://localhost:8000`
- Check network tab for failed requests

### Database Connection Issues?
- Ensure PostgreSQL is running
- Verify database credentials in `.env`
- Check database exists and pgvector extension is installed

### Gemini API Errors?
- Verify your `GOOGLE_API_KEY` is valid
- Check API quotas at [Google AI Studio](https://aistudio.google.com/)
- Review rate limits if hitting timeout errors

---

## 📊 Performance Tips

### Frontend
- Theme switching is instant with zero flash
- Chat messages use optimistic UI for perceived instant speed
- All callbacks are memoized to prevent re-renders
- Conversations are efficiently filtered and sorted

### Backend
- CORS preflight requests are cached for 1 hour
- Search queries timeout after 30 seconds
- AI generation timeout after 20 seconds
- Database connections are pooled and reused

---

## 🔑 Keyboard Shortcuts

### Chat Interface
- `Cmd/Ctrl + N` - Create new chat
- `/` - Focus search (when not in input)
- `Enter` - Send message
- `Shift + Enter` - New line in message
- `Esc` - Close sidebar (mobile)

---

## 📱 Responsive Design

The application works seamlessly on:
- 💻 Desktop (optimized)
- 📱 Mobile (responsive sidebar)
- 🎨 Tablet (adaptive layout)

---

## 🔒 Security Notes

### Production Checklist
- [ ] Set secure CORS origins (not wildcard)
- [ ] Use HTTPS for all connections
- [ ] Rotate API keys regularly
- [ ] Enable database SSL connections
- [ ] Set up proper authentication
- [ ] Review and sanitize user inputs
- [ ] Configure rate limiting

---

## 📚 Resources

### Documentation
- [Next.js Documentation](https://nextjs.org/docs)
- [FastAPI Documentation](https://fastapi.tiangolo.com/)
- [Gemini API Documentation](https://ai.google.dev/docs)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)

### Components
- [Radix UI](https://www.radix-ui.com/) - Accessible components
- [Framer Motion](https://www.framer.com/motion/) - Animations
- [TailwindCSS](https://tailwindcss.com/) - Styling
- [React Query](https://tanstack.com/query) - Data fetching

---

## 🎓 Tips & Best Practices

### For Chat
1. Use clear, specific questions for better AI responses
2. Check source citations for accuracy
3. Edit and resend messages if needed
4. Create separate conversations for different topics

### For Document Ingestion
1. Generate descriptions before anonymization
2. Review auto-extracted metadata
3. Add all relevant jargon replacements
4. Verify anonymized text before submission

### For Search
1. Use natural language queries
2. Apply filters to narrow results
3. Check relevance scores of sources
4. Review multiple sources for comprehensive answers

---

## 🆘 Support

For issues or questions:
1. Check the troubleshooting section above
2. Review `IMPROVEMENTS.md` for technical details
3. Check browser console and network tab for errors
4. Review backend logs for API errors

---

## 🎉 Enjoy Your Enhanced Quantum Experience!

The application now features:
- ⚡ Lightning-fast optimistic UI
- 🌗 Beautiful theme switching
- 🚀 Optimized performance
- ✨ Smooth animations throughout

Happy chatting! 🚀

---

**Version:** 3.0.0  
**Last Updated:** October 2025  
**Status:** Production Ready ✅



