-- Betalning (docs/BILLING.md).
-- billing_accounts: en rad per betalande konto (1:1 med users, skapas lat).
-- stripe_events: behandlade Stripe-event, så att webhooken är idempotent.
-- Befintliga konton: admin → exempt; övriga som äger minst en sajt (owner-
-- medlemskap) → trialing med 30 dagar räknat från lanseringen. Idempotent.

CREATE TABLE IF NOT EXISTS "billing_accounts" (
  "user_id" uuid PRIMARY KEY NOT NULL,
  "status" text DEFAULT 'trialing' NOT NULL,
  "plan" text,
  "interval" text,
  "trial_ends_at" timestamp with time zone NOT NULL,
  "stripe_customer_id" text,
  "stripe_subscription_id" text,
  "current_period_end" timestamp with time zone,
  "cancel_at_period_end" boolean DEFAULT false NOT NULL,
  "trial_reminder_sent_at" timestamp with time zone,
  "trial_ended_mail_sent_at" timestamp with time zone,
  "payment_failed_mail_sent_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "billing_accounts" ADD COLUMN IF NOT EXISTS "payment_failed_mail_sent_at" timestamp with time zone;
DO $$ BEGIN
  ALTER TABLE "billing_accounts" ADD CONSTRAINT "billing_accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS "billing_accounts_stripe_customer_idx" ON "billing_accounts" ("stripe_customer_id");
CREATE UNIQUE INDEX IF NOT EXISTS "billing_accounts_stripe_subscription_idx" ON "billing_accounts" ("stripe_subscription_id");

CREATE TABLE IF NOT EXISTS "stripe_events" (
  "id" text PRIMARY KEY NOT NULL,
  "type" text NOT NULL,
  "received_at" timestamp with time zone DEFAULT now() NOT NULL
);

INSERT INTO "billing_accounts" ("user_id", "status", "trial_ends_at")
SELECT "id", 'exempt', now()
FROM "users"
WHERE "role" = 'admin'
ON CONFLICT ("user_id") DO NOTHING;

INSERT INTO "billing_accounts" ("user_id", "status", "trial_ends_at")
SELECT u."id", 'trialing', now() + interval '30 days'
FROM "users" u
WHERE u."role" <> 'admin'
  AND EXISTS (
    SELECT 1 FROM "memberships" m WHERE m."user_id" = u."id" AND m."role" = 'owner'
  )
ON CONFLICT ("user_id") DO NOTHING;
