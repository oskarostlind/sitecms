-- Egna innehållstyper (samlingar), docs/RELEASE-1.0.md Fas 2.
-- collections: en rad per (sajt, nyckel), skapas/uppdateras av schema-sync.
-- entries: poster i en samling; data = fältnyckel → värde (jsonb).
-- Additiv och idempotent: rör inga befintliga tabeller.

CREATE TABLE IF NOT EXISTS "collections" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "site_id" uuid NOT NULL,
  "key" text NOT NULL,
  "label" text NOT NULL,
  "singular" text NOT NULL,
  "description" text,
  "title_field" text NOT NULL,
  "has_slug" boolean DEFAULT false NOT NULL,
  "sortable" boolean DEFAULT false NOT NULL,
  "fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
DO $$ BEGIN
  ALTER TABLE "collections" ADD CONSTRAINT "collections_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS "collections_site_key_idx" ON "collections" ("site_id", "key");

CREATE TABLE IF NOT EXISTS "entries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "site_id" uuid NOT NULL,
  "collection_id" uuid NOT NULL,
  "slug" text,
  "data" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "published" boolean DEFAULT false NOT NULL,
  "published_at" timestamp with time zone,
  "created_by" uuid,
  "updated_by" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
DO $$ BEGIN
  ALTER TABLE "entries" ADD CONSTRAINT "entries_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "entries" ADD CONSTRAINT "entries_collection_id_collections_id_fk" FOREIGN KEY ("collection_id") REFERENCES "public"."collections"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS "entries_collection_slug_idx" ON "entries" ("collection_id", "slug") WHERE "slug" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "entries_collection_sort_idx" ON "entries" ("collection_id", "sort_order");
CREATE INDEX IF NOT EXISTS "entries_collection_published_idx" ON "entries" ("collection_id", "published", "published_at");
CREATE INDEX IF NOT EXISTS "entries_site_idx" ON "entries" ("site_id");
