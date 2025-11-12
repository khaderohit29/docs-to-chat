CREATE TABLE "document_chunks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"document_id" uuid NOT NULL,
	"chunk_index" integer NOT NULL,
	"chunk_text" text NOT NULL,
	"enriched_text" text NOT NULL,
	"embedding" vector(1536),
	CONSTRAINT "idx_chunks_document_chunk" UNIQUE("document_id","chunk_index")
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"file_name" varchar(500) NOT NULL,
	"file_type" varchar(50),
	"file_size" bigint,
	"processing_method" varchar(50),
	"anonymized_title" text,
	"year_of_study" varchar(10),
	"study_region" varchar(100),
	"company_name" varchar(200),
	"status" varchar(50) DEFAULT 'uploaded' NOT NULL,
	"client_categories" text[] DEFAULT '{}' NOT NULL,
	"study_types" text[] DEFAULT '{}' NOT NULL,
	"research_methodologies" text[] DEFAULT '{}' NOT NULL,
	"consumer_segments" text[] DEFAULT '{}' NOT NULL,
	"miscellaneous_tags" text[] DEFAULT '{}' NOT NULL,
	"anonymized_text" text,
	"document_description" text,
	"jargons" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"total_chunks" integer DEFAULT 0 NOT NULL,
	"token_count" integer,
	"created_by" text
);
--> statement-breakpoint
CREATE TABLE "metadata_options" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"category" varchar(50) NOT NULL,
	"value" varchar(200) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "idx_metadata_category_value" UNIQUE("category","value")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"emailVerified" boolean NOT NULL,
	"image" text,
	"role" text,
	"banned" boolean,
	"banReason" text,
	"banExpires" timestamp with time zone,
	"accountStatus" text,
	"createdAt" timestamp with time zone NOT NULL,
	"updatedAt" timestamp with time zone NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "document_chunks" ADD CONSTRAINT "document_chunks_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_chunks_document_id" ON "document_chunks" USING btree ("document_id");--> statement-breakpoint
CREATE INDEX "idx_chunks_embedding" ON "document_chunks" USING ivfflat ("embedding" vector_cosine_ops) WITH (lists=100);--> statement-breakpoint
CREATE INDEX "idx_documents_file_name" ON "documents" USING btree ("file_name");--> statement-breakpoint
CREATE INDEX "idx_documents_created_at" ON "documents" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "idx_documents_status" ON "documents" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_documents_study_region" ON "documents" USING btree ("study_region");--> statement-breakpoint
CREATE INDEX "idx_documents_token_count" ON "documents" USING btree ("token_count");--> statement-breakpoint
CREATE INDEX "idx_documents_client_categories" ON "documents" USING gin ("client_categories");--> statement-breakpoint
CREATE INDEX "idx_documents_study_types" ON "documents" USING gin ("study_types");--> statement-breakpoint
CREATE INDEX "idx_documents_research_methodologies" ON "documents" USING gin ("research_methodologies");--> statement-breakpoint
CREATE INDEX "idx_documents_consumer_segments" ON "documents" USING gin ("consumer_segments");--> statement-breakpoint
CREATE INDEX "idx_metadata_category" ON "metadata_options" USING btree ("category");--> statement-breakpoint
CREATE INDEX "idx_metadata_active" ON "metadata_options" USING btree ("is_active");