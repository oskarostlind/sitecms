-- Fas 4 — egna roller (docs/RELEASE-1.0.md "Fas 4"). Additiv och idempotent.
--
-- site_roles: sajtens egna roller. permissions är ett normaliserat objekt
-- (lib/permissions: validatePermissions) — ägarsaker kan aldrig lagras där.
-- memberships.custom_role_id / auth_tokens.custom_role_id pekar på en roll i
-- SAMMA sajt: den sammansatta främmande nyckeln (custom_role_id, site_id) →
-- site_roles(id, site_id) gör att en roll från sajt A aldrig kan hamna på ett
-- medlemskap eller en inbjudan i sajt B, oavsett vad applikationen gör.
-- ON DELETE NO ACTION: en roll som används går inte att radera (ägaren måste
-- flytta medlemmarna först). NO ACTION (inte RESTRICT) kontrolleras i slutet av
-- satsen, så när en hel sajt raderas (cascade på både memberships och
-- site_roles) fungerar det som förut.
-- publish_requests: "Begär publicering" — en rad per enhet (samma nyckel som
-- content_drafts i fas 1) + när ägare/redaktörer senast fick mejl (högst ett
-- per enhet och timme).

CREATE TABLE IF NOT EXISTS "site_roles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "site_id" uuid NOT NULL,
  "name" text NOT NULL,
  "description" text,
  "permissions" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
DO $$ BEGIN
  ALTER TABLE "site_roles" ADD CONSTRAINT "site_roles_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "site_roles" ADD CONSTRAINT "site_roles_permissions_object" CHECK (jsonb_typeof("permissions") = 'object');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS "site_roles_site_name_idx" ON "site_roles" ("site_id", lower("name"));
-- Mål för de sammansatta främmande nycklarna nedan. En UNIQUE-constraint (inte
-- bara ett index) så att lib/db/schema.ts kan deklarera samma sak och
-- `drizzle-kit export/push` skapar den före nycklarna.
DO $$ BEGIN
  ALTER TABLE "site_roles" ADD CONSTRAINT "site_roles_id_site_unique" UNIQUE ("id", "site_id");
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;

ALTER TABLE "memberships" ADD COLUMN IF NOT EXISTS "custom_role_id" uuid;
DO $$ BEGIN
  ALTER TABLE "memberships" ADD CONSTRAINT "memberships_custom_role_site_fk" FOREIGN KEY ("custom_role_id", "site_id") REFERENCES "public"."site_roles"("id", "site_id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
-- En egen roll kan bara sitta på ett redaktörsmedlemskap — en ägare har alltid allt.
DO $$ BEGIN
  ALTER TABLE "memberships" ADD CONSTRAINT "memberships_custom_role_editor_only" CHECK ("custom_role_id" IS NULL OR "role" = 'editor');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS "memberships_custom_role_idx" ON "memberships" ("custom_role_id");

ALTER TABLE "auth_tokens" ADD COLUMN IF NOT EXISTS "custom_role_id" uuid;
DO $$ BEGIN
  ALTER TABLE "auth_tokens" ADD CONSTRAINT "auth_tokens_custom_role_site_fk" FOREIGN KEY ("custom_role_id", "site_id") REFERENCES "public"."site_roles"("id", "site_id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "auth_tokens" ADD CONSTRAINT "auth_tokens_custom_role_editor_only" CHECK ("custom_role_id" IS NULL OR "membership_role" = 'editor');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS "auth_tokens_custom_role_idx" ON "auth_tokens" ("custom_role_id");

CREATE TABLE IF NOT EXISTS "publish_requests" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "site_id" uuid NOT NULL,
  "entity_type" text NOT NULL,
  "entity_id" text NOT NULL,
  "locale" text DEFAULT '' NOT NULL,
  "requested_by" uuid,
  "requested_by_email" text NOT NULL,
  "requested_at" timestamp with time zone DEFAULT now() NOT NULL,
  "last_notified_at" timestamp with time zone
);
DO $$ BEGIN
  ALTER TABLE "publish_requests" ADD CONSTRAINT "publish_requests_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "publish_requests" ADD CONSTRAINT "publish_requests_requested_by_users_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS "publish_requests_entity_idx" ON "publish_requests" ("site_id", "entity_type", "entity_id", "locale");
