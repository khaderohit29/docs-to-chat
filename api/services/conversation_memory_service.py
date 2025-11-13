"""
Conversation Memory Service

Handles formatting and managing conversation history for multi-turn conversations.
Provides utilities to format conversation history for LLM prompts.
"""

import logging
import re
from typing import List, Optional, Dict, Any
from api.schemas.document import ConversationMessage

logger = logging.getLogger(__name__)


class ConversationMemoryService:
    """Service for managing conversation memory and context"""
    
    # Maximum number of previous messages to include (to avoid token limits)
    MAX_HISTORY_MESSAGES = 10
    
    # Maximum total characters in history (rough token estimate: 1 token ≈ 4 chars)
    MAX_HISTORY_CHARS = 8000  # ~2000 tokens
    
    @staticmethod
    def format_conversation_history(
        history: Optional[List[ConversationMessage]],
        max_messages: Optional[int] = None,
        max_chars: Optional[int] = None
    ) -> str:
        """
        Format conversation history into a string for inclusion in prompts.
        
        Args:
            history: List of previous conversation messages
            max_messages: Maximum number of messages to include (default: MAX_HISTORY_MESSAGES)
            max_chars: Maximum total characters to include (default: MAX_HISTORY_CHARS)
            
        Returns:
            Formatted conversation history string, or empty string if no history
        """
        if not history or len(history) == 0:
            return ""
        
        max_messages = max_messages or ConversationMemoryService.MAX_HISTORY_MESSAGES
        max_chars = max_chars or ConversationMemoryService.MAX_HISTORY_CHARS
        
        # Filter and validate messages
        valid_messages = []
        for msg in history:
            # Convert dict to ConversationMessage if needed
            if isinstance(msg, dict):
                if 'role' not in msg or 'content' not in msg:
                    logger.debug(f"Skipping message missing required fields: {list(msg.keys())}")
                    continue
                try:
                    msg = ConversationMessage(role=msg['role'], content=msg['content'])
                except Exception as e:
                    logger.warning(f"Invalid message format: {e}")
                    continue
            elif not isinstance(msg, ConversationMessage):
                logger.warning(f"Skipping invalid message type: {type(msg)}")
                continue
            
            # Only include user and assistant messages
            if msg.role not in ['user', 'assistant']:
                logger.debug(f"Skipping message with invalid role: {msg.role}")
                continue
            
            # Skip empty messages
            if not msg.content or not msg.content.strip():
                logger.debug("Skipping empty message")
                continue
                
            valid_messages.append(msg)
        
        if not valid_messages:
            return ""
        
        # Take only the most recent messages (keep chronological order)
        # We want to keep the most recent context for better continuity
        recent_messages = valid_messages[-max_messages:]
        
        # Format messages
        formatted_parts = []
        total_chars = 0
        
        for msg in recent_messages:
            role_label = "User" if msg.role == "user" else "Assistant"
            content = msg.content.strip()
            
            # Estimate message size
            message_text = f"{role_label}: {content}\n"
            message_chars = len(message_text)
            
            # Check if adding this message would exceed char limit
            if max_chars and total_chars + message_chars > max_chars:
                # Truncate current message if needed
                remaining_chars = max_chars - total_chars
                if remaining_chars > 50:  # Only include if we have meaningful space
                    truncated_content = content[:remaining_chars - len(f"{role_label}: \n") - 10] + "..."
                    formatted_parts.append(f"{role_label}: {truncated_content}")
                break
            
            formatted_parts.append(message_text)
            total_chars += message_chars
        
        if not formatted_parts:
            return ""
        
        # Join with separator
        history_text = "\n".join(formatted_parts)
        
        logger.debug(f"Formatted {len(formatted_parts)} messages ({total_chars} chars) from conversation history")
        return history_text.strip()
    
    @staticmethod
    def build_prompt_with_history(
        base_prompt: str,
        query: str,
        conversation_history: Optional[List[ConversationMessage]] = None,
        include_history_instruction: bool = True
    ) -> str:
        """
        Build a complete prompt that includes conversation history.
        
        Args:
            base_prompt: Base prompt with document context (should end with instruction text)
            query: Current user query
            conversation_history: Previous conversation messages
            include_history_instruction: Whether to include instructions about using history
            
        Returns:
            Complete prompt with conversation history included
        """
        # Format conversation history if available
        history_text = ConversationMemoryService.format_conversation_history(conversation_history)
        
        # If no history, return base prompt with query
        if not history_text:
            return f"{base_prompt}\nQuery: {query}\nAnswer: "
        
        # Build history section
        history_section = f"Previous conversation:\n{history_text}"
        
        # Add instruction about using history
        if include_history_instruction:
            history_section += (
                "\n\nUse the previous conversation context to provide a coherent and contextual response. "
                "Reference previous questions and answers when relevant."
            )
        
        # Build final prompt: base_prompt + history + query
        return f"{base_prompt}\n{history_section}\n\nQuery: {query}\nAnswer: "
    
    @staticmethod
    def is_conversation_only_query(query: str) -> bool:
        """
        Determine if a query is conversation-focused and doesn't need document context.
        
        Examples: "summarize the previous answer", "what did you say about X?", 
        "can you explain that again?", "tell me more about what we discussed"
        
        Args:
            query: The user query to analyze
            
        Returns:
            True if query appears to be conversation-only, False if it needs document context
        """
        if not query or not query.strip():
            return False
        
        query_lower = query.lower().strip()
        
        # Keywords/phrases that indicate conversation-only queries
        conversation_keywords = [
            'summarize', 'summary', 'summarise', 'summaries', 'conclusion', 'conclusions',
            'previous answer', 'previous response', 'what you said', 'what did you say',
            'explain that', 'explain again', 'clarify that', 'elaborate on that',
            'tell me more about what', 'what we discussed', 'our conversation',
            'can you repeat', 'can you rephrase', 'what was your answer',
            'remind me', 'recall', 'remember when', 'earlier you said',
            'in your previous', 'you mentioned', 'you said that',
            'based on our conversation', 'from our discussion', 'what is the conclusion'
            
        ]
        
        # Check if query starts with or contains conversation keywords
        for keyword in conversation_keywords:
            if keyword in query_lower:
                return True
        
        # Check for questions about the conversation itself
        conversation_question_patterns = [
            r'^what (did|does|was|were)',
            r'^can you (explain|clarify|repeat|rephrase)',
            r'^tell me (more|again)',
            r'^(remind|recall|remember)',
        ]
        
        for pattern in conversation_question_patterns:
            if re.match(pattern, query_lower):
                return True
        
        return False
    
    @staticmethod
    def build_conversation_only_prompt(
        query: str,
        conversation_history: Optional[List[ConversationMessage]] = None
    ) -> str:
        """
        Build a prompt for conversation-only queries (no document context needed).
        
        This is used when the query is about the conversation itself (e.g., 
        "summarize the previous answer") and doesn't require document retrieval.
        
        Args:
            query: Current user query
            conversation_history: Previous conversation messages
            
        Returns:
            Complete prompt with only conversation history (no document context)
        """
        if not conversation_memory_service.should_include_history(conversation_history):
            # If no valid history, we can't answer conversation-only queries
            return (
                "I don't have any previous conversation context to reference. "
                "Please ask a question about the documents, or start a new conversation.\n\n"
                f"Query: {query}\nAnswer: "
            )
        
        history_text = ConversationMemoryService.format_conversation_history(conversation_history)
        
        if not history_text:
            return (
                "I don't have enough conversation history to answer your question. "
                "Please ask a question about the documents.\n\n"
                f"Query: {query}\nAnswer: "
            )
        
        # Build conversation-focused prompt
        prompt = (
            "You are an AI assistant having a conversation with a user. "
            "Below is the previous conversation history.\n\n"
            f"Previous conversation:\n{history_text}\n\n"
            "Based ONLY on the conversation history above (not on any external documents), "
            "answer the user's question. If the question requires information from documents "
            "that wasn't mentioned in the conversation, let the user know.\n\n"
            f"Query: {query}\n"
            "Answer: "
        )
        
        return prompt
    
    @staticmethod
    def should_include_history(history: Optional[List[ConversationMessage]]) -> bool:
        """
        Determine if conversation history should be included.
        
        Args:
            history: Conversation history to check
            
        Returns:
            True if history should be included, False otherwise
        """
        if not history or len(history) == 0:
            return False
        
        # Only include if there are at least 2 messages (one user, one assistant)
        # This ensures we have a meaningful conversation context
        valid_count = 0
        for msg in history:
            if isinstance(msg, ConversationMessage):
                if msg.role in ['user', 'assistant'] and msg.content and msg.content.strip():
                    valid_count += 1
            elif isinstance(msg, dict):
                role = msg.get('role')
                content = msg.get('content')
                if role in ['user', 'assistant'] and content and str(content).strip():
                    valid_count += 1
            
            # Early exit if we have enough valid messages
            if valid_count >= 2:
                return True
        
        return False


# Singleton instance
conversation_memory_service = ConversationMemoryService()

