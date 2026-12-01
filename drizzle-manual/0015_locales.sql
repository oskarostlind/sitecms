-- Flera språk (docs/RELEASE-1.0.md Fas 3). Additiv och idempotent.
--
-- sites.default_locale / sites.locales: sajtens språk (BCP-47, högst 10, se
-- lib/i18n/locales.ts). Befintliga sajter får 'sv' / '{sv}' och märker
-- ingenting: utan ?locale är API-svaren exakt som förut.
--
-- content_translations: publicerade översättningar till ANDRA språk än
-- standardspråket. Standardspråket ligger kvar i live-tabellerna (blocks,
-- posts, services, seo_meta). `data` har samma form som Fas 1:s utkast och
-- revisioner för samma enhetstyp (lib/i18n/shapes.ts). entity_id är text:
-- page/post = uuid som text, services = sajtens id, seo = page_slug.
ALTER TABLE "sites" ADD COLUMN IF NOT EXISTS "default_locale" text DEFAULT 'sv' NOT NULL;
ALTER TABLE "sites" ADD COLUMN IF NOT EXISTS "locales" text[] DEFAULT '{sv}'::text[] NOT NULL;

CREATE TABLE IF NOT EXISTS "content_translations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "site_id" uuid NOT NULL,
  "entity_type" text NOT NULL,
  "entity_id" text NOT NULL,
  "locale" text NOT NULL,
  "data" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "updated_by" uuid,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
DO $$ BEGIN
  ALTER TABLE "content_translations" ADD CONSTRAINT "content_translations_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS "content_translations_entity_locale_idx" ON "content_translations" ("site_id", "entity_type", "entity_id", "locale");
-- Översättningsvyn och API:t läser "alla översättningar för sajten på språket X".
CREATE INDEX IF NOT EXISTS "content_translations_site_locale_idx" ON "content_translations" ("site_id", "locale", "entity_type");
