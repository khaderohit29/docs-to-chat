// Export Drizzle database instance
export { db } from './drizzle';
export type { DB } from './drizzle';

// Export schema tables
export { user, session, account, verification, jwks, documents, documentChunks, metadataOptions } from './schema';

// Export relations
export { documentsRelations, documentChunksRelations, userRelations, sessionRelations, accountRelations, metadataOptionsRelations } from './schema';

// Export types
export type { User, NewUser, Document, NewDocument, DocumentChunk, NewDocumentChunk, MetadataOption, NewMetadataOption } from './schema';

