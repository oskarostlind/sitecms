-- Gratis åtkomst från admin (docs/BILLING.md "Gratis åtkomst och provperiod").
-- billing_accounts.status = 'exempt' + vem som beviljade, när och varför. Idempotent.
ALTER TABLE "billing_accounts" ADD COLUMN IF NOT EXISTS "exempt_note" text;
ALTER TABLE "billing_accounts" ADD COLUMN IF NOT EXISTS "exempt_granted_by" uuid;
ALTER TABLE "billing_accounts" ADD COLUMN IF NOT EXISTS "exempt_granted_at" timestamp with time zone;
