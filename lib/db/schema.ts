import { pgTable, text, timestamp, uuid, varchar, bigint, integer, boolean, jsonb, index, vector, unique } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Better Auth tables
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

// Session table (Better Auth)
export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expiresAt', { withTimezone: true }).notNull(),
  token: text('token').notNull().unique(),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
  createdAt: timestamp('createdAt', { withTimezone: true }).notNull(),
  updatedAt: timestamp('updatedAt', { withTimezone: true }).notNull(),
});

// Account table (Better Auth - for OAuth providers)
export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('accountId').notNull(),
  providerId: text('providerId').notNull(),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('accessToken'),
  refreshToken: text('refreshToken'),
  idToken: text('idToken'),
  accessTokenExpiresAt: timestamp('accessTokenExpiresAt', { withTimezone: true }),
  refreshTokenExpiresAt: timestamp('refreshTokenExpiresAt', { withTimezone: true }),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('createdAt', { withTimezone: true }).notNull(),
  updatedAt: timestamp('updatedAt', { withTimezone: true }).notNull(),
});

// Verification table (Better Auth - for email verification, password reset)
export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expiresAt', { withTimezone: true }).notNull(),
  createdAt: timestamp('createdAt', { withTimezone: true }),
  updatedAt: timestamp('updatedAt', { withTimezone: true }),
});

// JWKS table (Better Auth - for JWT plugin)
export const jwks = pgTable('jwks', {
  id: text('id').primaryKey(),
  publicKey: text('publicKey').notNull(),
  privateKey: text('privateKey').notNull(),
  createdAt: timestamp('createdAt', { withTimezone: true }),
  updatedAt: timestamp('updatedAt', { withTimezone: true }),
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
  sessions: many(session),
  accounts: many(account),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}));

export const metadataOptionsRelations = relations(metadataOptions, () => ({}));

// Conversations table
export const conversations = pgTable('conversations', {
  id: uuid('id').primaryKey().defaultRandom(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  title: text('title').notNull(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
}, (table) => ({
  userIdIdx: index('idx_conversations_user_id').on(table.userId),
  updatedAtIdx: index('idx_conversations_updated_at').on(table.updatedAt),
}));

// Messages table
export const messages = pgTable('messages', {
  id: uuid('id').primaryKey().defaultRandom(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  conversationId: uuid('conversation_id').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
  role: varchar('role', { length: 20 }).notNull(), // 'user' or 'assistant'
  content: text('content').notNull(),
  searchResults: jsonb('search_results').notNull().default([]),
}, (table) => ({
  conversationIdIdx: index('idx_messages_conversation_id').on(table.conversationId),
  createdAtIdx: index('idx_messages_created_at').on(table.createdAt),
}));

// Relations
export const conversationsRelations = relations(conversations, ({ one, many }) => ({
  user: one(user, {
    fields: [conversations.userId],
    references: [user.id],
  }),
  messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, {
    fields: [messages.conversationId],
    references: [conversations.id],
  }),
}));

// Export types
export type User = typeof user.$inferSelect;
export type NewUser = typeof user.$inferInsert;

export type Document = typeof documents.$inferSelect;
export type NewDocument = typeof documents.$inferInsert;

export type DocumentChunk = typeof documentChunks.$inferSelect;
export type NewDocumentChunk = typeof documentChunks.$inferInsert;

export type MetadataOption = typeof metadataOptions.$inferSelect;
export type NewMetadataOption = typeof metadataOptions.$inferInsert;

export type Conversation = typeof conversations.$inferSelect;
export type NewConversation = typeof conversations.$inferInsert;

export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;

