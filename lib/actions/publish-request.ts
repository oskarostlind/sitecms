"use server";

import { revalidatePath } from "next/cache";
import { listDrafts } from "@/lib/content/store";
import {
  checkContentTarget,
  entityTitles,
  resolveContentEntity,
  storedRequestLocale,
} from "@/lib/permissions/content-guard";
import { getT } from "@/lib/ui-lang-server";
import { notifyPublishRequest } from "@/lib/permissions/publish-request";

/**
 * "Begär publicering" i sparraden (docs/RELEASE-1.0.md fas 4): en medlem som
 * får spara utkast men inte publicera markerar utkastet och de som får
 * publicera enheten mejlas (högst ett mejl per enhet och timme).
 *
 * Guard: checkContentTarget(target, "request") = redigeringsrätt på enheten
 * (sidans slug via pages.id + site_id), sajten i utkastläge, rollen SAKNAR
 * content.publish (den som kan publicera publicerar själv) + billing.
 */

export type RequestPublishTarget = { siteId: string; type: string; entityId: string; locale?: string | null };

export type RequestPublishResult =
  | { ok: true; message: string; request: { by: string; at: string } }
  | { ok: false; error: string; code?: "forbidden" | "locked" | "no-draft" | "invalid" };

export async function requestPublishAction(target: RequestPublishTarget): Promise<RequestPublishResult> {
  const check = await checkContentTarget(target, "request");
  if (!check.ok) return { ok: false, error: check.error, code: check.code };
  const user = check.access.user;
  const t = await getT();

  // Riktig språkkod från sparraden → lagrad nyckel ('' = standardspråket).
  const locale = await storedRequestLocale(target.siteId, target.locale);
  if (locale === null) return { ok: false, error: t("Språket finns inte på sajten.", "The site doesn't have that language."), code: "invalid" };
  try {
    const drafts = await listDrafts(target.siteId);
    const hasDraft = drafts.some((d) => d.type === target.type && d.entityId === target.entityId && d.locale === locale);
    if (!hasDraft) return { ok: false, error: t("Det finns inget sparat utkast att publicera. Spara först.", "There is no saved draft to publish. Save first."), code: "no-draft" };

    const [entity, [info]] = await Promise.all([
      resolveContentEntity(target.siteId, target.type, target.entityId),
      entityTitles(target.siteId, [{ type: target.type, entityId: target.entityId }]),
    ]);
    if (!entity || !info) return { ok: false, error: t("Ogiltig begäran.", "Invalid request."), code: "invalid" };

    const result = await notifyPublishRequest({
      siteId: target.siteId,
      entity,
      entityType: target.type,
      entityId: target.entityId,
      locale,
      entityLabel: info.label,
      path: info.href,
      requestedBy: user,
    });
    revalidatePath(`/admin/sites/${target.siteId}`, "layout");
    return {
      ok: true,
      message:
        result.mailed > 0
          ? t("Publicering begärd. De som kan publicera har fått ett mejl.", "Publishing requested. Those who can publish have been emailed.")
          : t(
              "Publicering begärd. Den syns för dem som kan publicera på översikten.",
              "Publishing requested. Those who can publish will see it on the overview.",
            ),
      request: { by: user.name?.trim() || user.email, at: new Date().toISOString() },
    };
  } catch (err) {
    console.error("requestPublishAction misslyckades", err);
    return { ok: false, error: t("Kunde inte begära publicering. Försök igen.", "Couldn't request publishing. Try again.") };
  }
}
