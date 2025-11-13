// Export Drizzle database instance
export { db } from './drizzle';
export type { DB } from './drizzle';

// Export schema tables
export { user, session, account, verification, jwks, documents, documentChunks, metadataOptions, conversations, messages } from './schema';

// Export relations
export { documentsRelations, documentChunksRelations, userRelations, sessionRelations, accountRelations, metadataOptionsRelations, conversationsRelations, messagesRelations } from './schema';

// Export types
export type { User, NewUser, Document, NewDocument, DocumentChunk, NewDocumentChunk, MetadataOption, NewMetadataOption, Conversation, NewConversation, Message, NewMessage } from './schema';

