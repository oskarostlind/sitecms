/**
 * Radering av ett konto (admin: deleteUserAction, användaren själv: closeAccountAction).
 *
 * Äldre tabeller sköts av främmande nycklar i lib/db/schema.ts: medlemskap,
 * auth-tokens, förhandsgranskningar, billing och begär-publicering-kvoten
 * raderas (cascade), `content_drafts.updated_by/scheduled_by` och
 * `publish_requests.requested_by` nollas (set null). Aktivitetsloggen
 * (`audit_logs`) behålls som den är — så som kontoraderingen alltid har gjort.
 *
 * Release 1.0 lade till kolumner som pekar på användaren UTAN främmande nyckel
 * eller med e-postadressen kopierad. De anonymiseras här, i samma transaktion
 * som kontot raderas (runAtomic: en `db.batch` med neon-http, en transaktion med pg):
 * - `content_revisions.created_by` → null, `created_by_email` → "Borttagen användare"
 *   (null betyder "systemet" i historiken, t.ex. schemalagd publicering)
 * - `publish_requests.requested_by_email` → "Borttagen användare" (kolumnen är NOT NULL)
 * - `entries.created_by/updated_by`, `content_translations.updated_by` → null
 */
import { eq } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { contentRevisions, contentTranslations, entries, publishRequests, users } from "@/lib/db/schema";
import { runAtomic, type AtomicQ } from "@/lib/db/atomic";

/** Visas i stället för e-postadressen till ett raderat konto. */
export const DELETED_USER_LABEL = "Borttagen användare";

/** Anonymiseringen av release 1.0:s kolumner för användaren — byggs med `q` (runAtomic). */
export function anonymizeUserContent(q: AtomicQ, userId: string): BatchItem<"pg">[] {
  return [
    q.update(contentRevisions).set({ createdBy: null, createdByEmail: DELETED_USER_LABEL }).where(eq(contentRevisions.createdBy, userId)),
    q.update(publishRequests).set({ requestedBy: null, requestedByEmail: DELETED_USER_LABEL }).where(eq(publishRequests.requestedBy, userId)),
    q.update(entries).set({ createdBy: null }).where(eq(entries.createdBy, userId)),
    q.update(entries).set({ updatedBy: null }).where(eq(entries.updatedBy, userId)),
    q.update(contentTranslations).set({ updatedBy: null }).where(eq(contentTranslations.updatedBy, userId)),
  ];
}

/** Anonymiserar och raderar kontot i en transaktion. Kontrollerna (sista admin/ägare, billing) görs före. */
export async function deleteUserAccount(userId: string): Promise<void> {
  await runAtomic((q) => [...anonymizeUserContent(q, userId), q.delete(users).where(eq(users.id, userId))]);
}
