-- Release 1.0, fas 1 (docs/RELEASE-1.0.md): utkast, publicering,
-- versionshistorik och schemaläggning.
--
-- sites.draft_mode: av för alla befintliga sajter (default false) — createSite
-- slår på det för nya sajter i koden. content_drafts: ett utkast per enhet
-- (sida, inlägg, tjänstelistan, SEO per sida) och språk. content_revisions:
-- ögonblicksbild av enhetens publicerade läge efter varje ändring.
-- Bara nya objekt — inget befintligt ändras. Idempotent.
--
-- locale: '' = standardspråket (ALDRIG sajtens faktiska kod), annars
-- översättningens språkkod (arkitektbeslut 2026-11-30, lib/i18n/locale-key.ts).
-- Filen var aldrig körd i produktion med det tidigare defaultvärdet 'sv';
-- ALTER-satserna nedan rättar en lokal/e2e-databas där den redan körts.
-- Ingen datamigrering: en rad med locale 'sv' kan vara en riktig översättning
-- (sajt med standardspråk en och svenska som andra språk) och lämnas orörd.
ALTER TABLE "sites" ADD COLUMN IF NOT EXISTS "draft_mode" boolean DEFAULT false NOT NULL;

CREATE TABLE IF NOT EXISTS "content_drafts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "site_id" uuid NOT NULL,
  "entity_type" text NOT NULL,
  "entity_id" text NOT NULL,
  "locale" text DEFAULT '' NOT NULL,
  "data" jsonb NOT NULL,
  "base_revision_id" uuid,
  "updated_by" uuid,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "scheduled_at" timestamp with time zone,
  "scheduled_by" uuid,
  "logged_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
DO $$ BEGIN
  ALTER TABLE "content_drafts" ADD CONSTRAINT "content_drafts_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "content_drafts" ADD CONSTRAINT "content_drafts_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "content_drafts" ADD CONSTRAINT "content_drafts_scheduled_by_users_id_fk" FOREIGN KEY ("scheduled_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS "content_drafts_entity_idx" ON "content_drafts" ("site_id", "entity_type", "entity_id", "locale");
-- Lata publiceringen (content-/posts-API:t, panelen): EXISTS per sajt.
CREATE INDEX IF NOT EXISTS "content_drafts_site_scheduled_idx" ON "content_drafts" ("site_id", "scheduled_at") WHERE "scheduled_at" IS NOT NULL;
-- Cronen: förfallna utkast över alla sajter.
CREATE INDEX IF NOT EXISTS "content_drafts_scheduled_idx" ON "content_drafts" ("scheduled_at") WHERE "scheduled_at" IS NOT NULL;

CREATE TABLE IF NOT EXISTS "content_revisions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "site_id" uuid NOT NULL,
  "entity_type" text NOT NULL,
  "entity_id" text NOT NULL,
  "locale" text DEFAULT '' NOT NULL,
  "data" jsonb NOT NULL,
  "kind" text NOT NULL,
  "parent_revision_id" uuid,
  "created_by" uuid,
  "created_by_email" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
DO $$ BEGIN
  ALTER TABLE "content_revisions" ADD CONSTRAINT "content_revisions_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS "content_revisions_entity_created_idx" ON "content_revisions" ("site_id", "entity_type", "entity_id", "locale", "created_at");
-- Optimistisk låsning: två revisioner kan inte bygga på samma föregångare.
-- En samtidig publicering mot samma enhet får unique violation och hela
-- skrivningen (live-tabeller + revision + utkast) rullas tillbaka.
CREATE UNIQUE INDEX IF NOT EXISTS "content_revisions_parent_idx" ON "content_revisions" ("site_id", "entity_type", "entity_id", "locale", (coalesce("parent_revision_id", '00000000-0000-0000-0000-000000000000'::uuid)));
CREATE INDEX IF NOT EXISTS "content_revisions_created_idx" ON "content_revisions" ("created_at");
ALTER TABLE "content_drafts" ALTER COLUMN "locale" SET DEFAULT '';
ALTER TABLE "content_revisions" ALTER COLUMN "locale" SET DEFAULT '';
