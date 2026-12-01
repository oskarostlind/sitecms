-- Granskningen av release 1.0 (fynd 8): "Begär publicering" får högst
-- PUBLISH_REQUEST_USER_MAIL_LIMIT mejl per användare och sajt och timme.
-- En rad per (sajt, användare) med ett fast tidsfönster; räknas upp atomiskt
-- (lib/permissions/publish-request.ts). Additiv och idempotent.
CREATE TABLE IF NOT EXISTS "publish_request_quota" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "site_id" uuid NOT NULL,
  "user_id" uuid NOT NULL,
  "window_start" timestamp with time zone NOT NULL,
  "count" integer DEFAULT 0 NOT NULL
);
DO $$ BEGIN
  ALTER TABLE "publish_request_quota" ADD CONSTRAINT "publish_request_quota_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "publish_request_quota" ADD CONSTRAINT "publish_request_quota_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS "publish_request_quota_site_user_idx" ON "publish_request_quota" ("site_id", "user_id");
