-- Betalning (docs/BILLING.md "Provperiod per sajt"): sites.billing_trial_ends_at.
-- Sätts första gången sajten får en betalansvarig och ändras aldrig, så att
-- provperioden inte kan förlängas genom att flytta sajten till ett nyare konto.
-- Befintliga sajter med en betalansvarig som inte är admin/exempt får
-- now() + 30 dagar (samma som kontona fick i 0010). Idempotent.
ALTER TABLE "sites" ADD COLUMN IF NOT EXISTS "billing_trial_ends_at" timestamp with time zone;

UPDATE "sites" s
SET "billing_trial_ends_at" = now() + interval '30 days'
FROM (
  SELECT DISTINCT ON (m."site_id") m."site_id", m."user_id"
  FROM "memberships" m
  JOIN "sites" s2 ON s2."id" = m."site_id"
  WHERE m."role" = 'owner'
  ORDER BY m."site_id", (m."user_id" = s2."created_by_user_id") DESC NULLS LAST, m."created_at" ASC, m."user_id"::text ASC
) p
JOIN "users" u ON u."id" = p."user_id"
LEFT JOIN "billing_accounts" b ON b."user_id" = u."id"
WHERE s."id" = p."site_id"
  AND s."billing_trial_ends_at" IS NULL
  AND u."role" <> 'admin'
  AND COALESCE(b."status", 'trialing') <> 'exempt';
