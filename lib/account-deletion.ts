/**
 * Radering av ett konto (admin: deleteUserAction, användaren själv: closeAccountAction).
 *
 * Äldre tabeller sköts av främmande nycklar i lib/db/schema.ts: medlemskap,
 * auth-tokens, förhandsgranskningar, billing och begär-publicering-kvoten
 * raderas (cascade), `content_drafts.updated_by/scheduled_by` och
 * `publish_requests.requested_by` nollas (set null). Aktivitetsloggen
 * (`audit_logs`) behålls, men personens e-postadress tas bort ur den (se nedan).
 *
 * Release 1.0 lade till kolumner som pekar på användaren UTAN främmande nyckel
 * eller med e-postadressen kopierad. De anonymiseras här, i samma transaktion
 * som kontot raderas (runAtomic: en `db.batch` med neon-http, en transaktion med pg):
 * - `content_revisions.created_by` → null, `created_by_email` → "Borttagen användare"
 *   (null betyder "systemet" i historiken, t.ex. schemalagd publicering)
 * - `publish_requests.requested_by_email` → "Borttagen användare" (kolumnen är NOT NULL)
 * - `entries.created_by/updated_by`, `content_translations.updated_by` → null
 * - `audit_logs.user_email` på personens egna rader → "Borttagen användare"
 *   (`user_id` är NOT NULL utan främmande nyckel och behålls som ett id som inte
 *   längre pekar på någon), och adressen i fritexten `detail` på ALLA rader
 *   (t.ex. "Bjöd in anna@…" skriven av någon annan) → "Borttagen användare",
 *   skiftlägesokänsligt. Namn i fritexten rörs inte.
 * Raderingen själv loggas utan adress och namn (deleteUserAction, closeAccountAction).
 */
import { eq, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { auditLogs, contentRevisions, contentTranslations, entries, publishRequests, users } from "@/lib/db/schema";
import { runAtomic, type AtomicQ } from "@/lib/db/atomic";

/** Visas i stället för e-postadressen till ett raderat konto. */
export const DELETED_USER_LABEL = "Borttagen användare";

/** Regex-säker form av en e-postadress för Postgres `regexp_replace` (ARE). */
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Anonymiseringen av kolumnerna som pekar på användaren — byggs med `q` (runAtomic). */
export function anonymizeUserContent(q: AtomicQ, userId: string, email: string): BatchItem<"pg">[] {
  const address = email.trim();
  return [
    q.update(auditLogs).set({ userEmail: DELETED_USER_LABEL }).where(eq(auditLogs.userId, userId)),
    ...(address
      ? [
          q
            .update(auditLogs)
            .set({ detail: sql`regexp_replace(${auditLogs.detail}, ${escapeRegex(address)}, ${DELETED_USER_LABEL}, 'gi')` })
            .where(sql`strpos(lower(${auditLogs.detail}), lower(${address})) > 0`),
        ]
      : []),
    q.update(contentRevisions).set({ createdBy: null, createdByEmail: DELETED_USER_LABEL }).where(eq(contentRevisions.createdBy, userId)),
    q.update(publishRequests).set({ requestedBy: null, requestedByEmail: DELETED_USER_LABEL }).where(eq(publishRequests.requestedBy, userId)),
    q.update(entries).set({ createdBy: null }).where(eq(entries.createdBy, userId)),
    q.update(entries).set({ updatedBy: null }).where(eq(entries.updatedBy, userId)),
    q.update(contentTranslations).set({ updatedBy: null }).where(eq(contentTranslations.updatedBy, userId)),
  ];
}

/** Anonymiserar och raderar kontot i en transaktion. Kontrollerna (sista admin/ägare, billing) görs före. */
export async function deleteUserAccount(userId: string, email: string): Promise<void> {
  await runAtomic((q) => [...anonymizeUserContent(q, userId, email), q.delete(users).where(eq(users.id, userId))]);
}
