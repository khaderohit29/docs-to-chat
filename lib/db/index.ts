// Export Drizzle database instance
export { db } from './drizzle';
export type { DB } from './drizzle';

// Export schema tables
export { user, documents, documentChunks, metadataOptions } from './schema';

// Export relations
export { documentsRelations, documentChunksRelations, userRelations, metadataOptionsRelations } from './schema';

// Export types
export type { User, NewUser, Document, NewDocument, DocumentChunk, NewDocumentChunk, MetadataOption, NewMetadataOption } from './schema';

