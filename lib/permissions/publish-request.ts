import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { memberships, publishRequests, siteRoles, sites, users } from "@/lib/db/schema";
import { sendMail } from "@/lib/mail";
import { publishRequestEmail } from "@/lib/emails";
import { logActivity } from "@/lib/audit";
import { appUrl } from "@/lib/app-url";
import type { AuthUser } from "@/lib/guard";
import {
  PUBLISH_REQUEST_MAIL_INTERVAL_MS,
  publishRequestRecipients,
  type ContentEntity,
  type PublishCandidate,
} from "./index";

/**
 * "Begär publicering" (fas 4). Server-only, INTE en "use server"-fil —
 * anroparen (en server action i fas 1:s redigeringsvy) har redan kontrollerat
 * att användaren får begära publicering:
 *
 *   const access = await requireEntityWrite(siteId, entity, "save", draftMode);
 *   if (!canRequestPublish(access, entity, draftMode)) → forbidden
 *   await notifyPublishRequest({ … })
 *
 * Markerar utkastet (rad i publish_requests, samma nyckel som content_drafts)
 * och mejlar dem som kan publicera enheten — högst ett mejl per enhet och
 * timme. Kastar aldrig för mejlfel.
 */

export type PublishRequestInput = {
  siteId: string;
  /** Enheten (för behörighetskontrollen av mottagarna). */
  entity: ContentEntity;
  /** content_drafts.entity_type + entity_id (fas 1), t.ex. "page" + pages.id. */
  entityType: string;
  entityId: string;
  /** '' = standardspråket. */
  locale?: string;
  /** Läsbar etikett i mejlet, t.ex. "sidan Startsida". */
  entityLabel: string;
  /** Sökväg i panelen där utkastet granskas, t.ex. "/admin/sites/…/pages/…". */
  path: string;
  requestedBy: AuthUser;
};

export type PublishRequestResult = { marked: true; mailed: number; rateLimited: boolean };

export async function notifyPublishRequest(input: PublishRequestInput): Promise<PublishRequestResult> {
  const locale = input.locale ?? "";
  const now = new Date();

  // 1. Markera (upsert). last_notified_at rörs inte här.
  const [row] = await db
    .insert(publishRequests)
    .values({
      siteId: input.siteId,
      entityType: input.entityType,
      entityId: input.entityId,
      locale,
      requestedBy: input.requestedBy.id,
      requestedByEmail: input.requestedBy.email,
      requestedAt: now,
    })
    .onConflictDoUpdate({
      target: [publishRequests.siteId, publishRequests.entityType, publishRequests.entityId, publishRequests.locale],
      set: { requestedBy: input.requestedBy.id, requestedByEmail: input.requestedBy.email, requestedAt: now },
    })
    .returning({ id: publishRequests.id });

  await logActivity({
    userId: input.requestedBy.id,
    userEmail: input.requestedBy.email,
    siteId: input.siteId,
    action: "content.publish_requested",
    detail: `Bad om publicering av ${input.entityLabel}`,
  });

  // 2. Hastighetsbegränsning, atomiskt: bara den som lyckas flytta
  //    last_notified_at får skicka (samma regel som publishRequestMailDue).
  const cutoff = new Date(now.getTime() - PUBLISH_REQUEST_MAIL_INTERVAL_MS);
  const claimed = await db
    .update(publishRequests)
    .set({ lastNotifiedAt: now })
    .where(
      and(
        eq(publishRequests.id, row.id),
        or(isNull(publishRequests.lastNotifiedAt), lt(publishRequests.lastNotifiedAt, cutoff)),
      ),
    )
    .returning({ id: publishRequests.id });
  if (claimed.length === 0) return { marked: true, mailed: 0, rateLimited: true };

  // 3. Mottagare: medlemmar som själva kan publicera enheten.
  const [site] = await db.select({ name: sites.name }).from(sites).where(eq(sites.id, input.siteId)).limit(1);
  const rows = await db
    .select({
      userId: users.id,
      email: users.email,
      name: users.name,
      membershipRole: memberships.role,
      customRoleId: memberships.customRoleId,
      rolePermissions: siteRoles.permissions,
    })
    .from(memberships)
    .innerJoin(users, eq(memberships.userId, users.id))
    .leftJoin(siteRoles, and(eq(siteRoles.id, memberships.customRoleId), eq(siteRoles.siteId, memberships.siteId)))
    .where(eq(memberships.siteId, input.siteId));

  const candidates: PublishCandidate[] = rows.map((r) => ({
    userId: r.userId,
    email: r.email,
    name: r.name,
    membershipRole: r.membershipRole,
    // custom_role_id utan hittad roll → inga behörigheter (fail closed).
    customRolePermissions: r.customRoleId ? (r.rolePermissions ?? {}) : null,
  }));
  const recipients = publishRequestRecipients(candidates, input.entity, input.requestedBy.id);

  const url = `${await appUrl()}${input.path.startsWith("/") ? input.path : `/${input.path}`}`;
  let mailed = 0;
  for (const recipient of recipients) {
    const content = publishRequestEmail({
      name: recipient.name,
      requesterName: input.requestedBy.name || input.requestedBy.email,
      siteName: site?.name ?? "sajten",
      entityLabel: input.entityLabel,
      url,
    });
    const result = await sendMail({ to: recipient.email, ...content });
    if (result.ok) mailed += 1;
    else console.error(`[mail] publiceringsbegäran till ${recipient.email} misslyckades: ${result.error}`);
  }
  return { marked: true, mailed, rateLimited: false };
}

/** Tar bort markeringen (anropas av fas 1 när utkastet publiceras eller förkastas). */
export async function clearPublishRequest(siteId: string, entityType: string, entityId: string, locale = ""): Promise<void> {
  await db
    .delete(publishRequests)
    .where(
      and(
        eq(publishRequests.siteId, siteId),
        eq(publishRequests.entityType, entityType),
        eq(publishRequests.entityId, entityId),
        eq(publishRequests.locale, locale),
      ),
    );
}

/** Väntande begäranden för översikten (ägare/redaktörer med publiceringsrätt). */
export async function listPublishRequests(siteId: string) {
  return db
    .select({
      entityType: publishRequests.entityType,
      entityId: publishRequests.entityId,
      locale: publishRequests.locale,
      requestedByEmail: publishRequests.requestedByEmail,
      requestedAt: publishRequests.requestedAt,
    })
    .from(publishRequests)
    .where(eq(publishRequests.siteId, siteId))
    .orderBy(sql`${publishRequests.requestedAt} desc`)
    .limit(50);
}
