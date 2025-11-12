import { pgTable, text, timestamp, uuid, varchar, bigint, integer, boolean, jsonb, index, vector, unique } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// User table (Better Auth)
export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('emailVerified').notNull(),
  image: text('image'),
  role: text('role'),
  banned: boolean('banned'),
  banReason: text('banReason'),
  banExpires: timestamp('banExpires', { withTimezone: true }),
  accountStatus: text('accountStatus'),
  createdAt: timestamp('createdAt', { withTimezone: true }).notNull(),
  updatedAt: timestamp('updatedAt', { withTimezone: true }).notNull(),
});

// Documents table
export const documents = pgTable('documents', {
  id: uuid('id').primaryKey().defaultRandom(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  fileName: varchar('file_name', { length: 500 }).notNull(),
  fileType: varchar('file_type', { length: 50 }),
  fileSize: bigint('file_size', { mode: 'number' }),
  processingMethod: varchar('processing_method', { length: 50 }),
  anonymizedTitle: text('anonymized_title'),
  yearOfStudy: varchar('year_of_study', { length: 10 }),
  studyRegion: varchar('study_region', { length: 100 }),
  companyName: varchar('company_name', { length: 200 }),
  status: varchar('status', { length: 50 }).notNull().default('uploaded'),
  clientCategories: text('client_categories').array().notNull().default([]),
  studyTypes: text('study_types').array().notNull().default([]),
  researchMethodologies: text('research_methodologies').array().notNull().default([]),
  consumerSegments: text('consumer_segments').array().notNull().default([]),
  miscellaneousTags: text('miscellaneous_tags').array().notNull().default([]),
  anonymizedText: text('anonymized_text'),
  documentDescription: text('document_description'),
  jargons: jsonb('jargons').notNull().default({}),
  totalChunks: integer('total_chunks').notNull().default(0),
  tokenCount: integer('token_count'),
  createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
}, (table) => ({
  fileNameIdx: index('idx_documents_file_name').on(table.fileName),
  createdAtIdx: index('idx_documents_created_at').on(table.createdAt),
  statusIdx: index('idx_documents_status').on(table.status),
  studyRegionIdx: index('idx_documents_study_region').on(table.studyRegion),
  tokenCountIdx: index('idx_documents_token_count').on(table.tokenCount),
  clientCategoriesIdx: index('idx_documents_client_categories').using('gin', table.clientCategories),
  studyTypesIdx: index('idx_documents_study_types').using('gin', table.studyTypes),
  researchMethodologiesIdx: index('idx_documents_research_methodologies').using('gin', table.researchMethodologies),
  consumerSegmentsIdx: index('idx_documents_consumer_segments').using('gin', table.consumerSegments),
}));

// Document chunks table
export const documentChunks = pgTable('document_chunks', {
  id: uuid('id').primaryKey().defaultRandom(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  documentId: uuid('document_id').notNull().references(() => documents.id, { onDelete: 'cascade' }),
  chunkIndex: integer('chunk_index').notNull(),
  chunkText: text('chunk_text').notNull(),
  enrichedText: text('enriched_text').notNull(),
  embedding: vector('embedding', { dimensions: 1536 }),
}, (table) => ({
  documentIdIdx: index('idx_chunks_document_id').on(table.documentId),
  documentChunkIdx: unique('idx_chunks_document_chunk').on(table.documentId, table.chunkIndex),
  embeddingIdx: index('idx_chunks_embedding').using('ivfflat', table.embedding.op('vector_cosine_ops')).with({ lists: 100 }),
}));

// Metadata options table
export const metadataOptions = pgTable('metadata_options', {
  id: uuid('id').primaryKey().defaultRandom(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  category: varchar('category', { length: 50 }).notNull(),
  value: varchar('value', { length: 200 }).notNull(),
  isActive: boolean('is_active').notNull().default(true),
}, (table) => ({
  categoryIdx: index('idx_metadata_category').on(table.category),
  activeIdx: index('idx_metadata_active').on(table.isActive),
  categoryValueIdx: unique('idx_metadata_category_value').on(table.category, table.value),
}));

// Relations
export const documentsRelations = relations(documents, ({ one, many }) => ({
  creator: one(user, {
    fields: [documents.createdBy],
    references: [user.id],
  }),
  chunks: many(documentChunks),
}));

export const documentChunksRelations = relations(documentChunks, ({ one }) => ({
  document: one(documents, {
    fields: [documentChunks.documentId],
    references: [documents.id],
  }),
}));

export const userRelations = relations(user, ({ many }) => ({
  documents: many(documents),
}));

export const metadataOptionsRelations = relations(metadataOptions, () => ({}));

// Export types
export type User = typeof user.$inferSelect;
export type NewUser = typeof user.$inferInsert;

export type Document = typeof documents.$inferSelect;
export type NewDocument = typeof documents.$inferInsert;

export type DocumentChunk = typeof documentChunks.$inferSelect;
export type NewDocumentChunk = typeof documentChunks.$inferInsert;

export type MetadataOption = typeof metadataOptions.$inferSelect;
export type NewMetadataOption = typeof metadataOptions.$inferInsert;

