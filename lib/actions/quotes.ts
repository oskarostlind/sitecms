"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, quoteRequests, quoteStatusValues, type QuoteStatus } from "@/lib/db";
import { requirePermission } from "@/lib/permissions/guard";
import { logActivity } from "@/lib/audit";
import { deleteAttachmentBlobs } from "@/lib/quote-attachments";
import { tx, type UiText } from "@/lib/ui-lang";
import { getT } from "@/lib/ui-lang-server";

const STATUS_LABELS: Record<QuoteStatus, UiText> = {
  ny: tx("ny", "new"),
  besvarad: tx("besvarad", "answered"),
  arkiverad: tx("arkiverad", "archived"),
};

/*
 * Fas 4: quotes.manage (som kräver quotes.view). Ingen billing-guard — som
 * förut: förfrågningarna är besökarnas och ska gå att hantera även på en låst
 * sajt (docs/BILLING.md listar dem inte bland det som stängs).
 */

export async function setQuoteStatus(siteId: string, quoteId: string, formData: FormData): Promise<void> {
  const { user } = await requirePermission(siteId, "quotes.manage");
  const status = formData.get("status");
  if (typeof status !== "string" || !quoteStatusValues.includes(status as QuoteStatus)) {
    redirect(`/admin/sites/${siteId}/forfragningar/${quoteId}?error=status`);
  }

  const [row] = await db
    .update(quoteRequests)
    .set({ status: status as QuoteStatus, updatedAt: new Date() })
    .where(and(eq(quoteRequests.id, quoteId), eq(quoteRequests.siteId, siteId)))
    .returning({ name: quoteRequests.name });

  if (row) {
    const t = await getT();
    await logActivity({
      userId: user.id,
      userEmail: user.email,
      siteId,
      action: "quotes.status",
      detail: t(
        `Markerade förfrågan från ${row.name} som ${STATUS_LABELS[status as QuoteStatus][0]}`,
        `Marked the request from ${row.name} as ${STATUS_LABELS[status as QuoteStatus][1]}`,
      ),
    });
  }

  revalidatePath(`/admin/sites/${siteId}/forfragningar`, "layout");
  redirect(`/admin/sites/${siteId}/forfragningar/${quoteId}?saved=1`);
}

/** Permanently deletes a request (e.g. when the customer asks to be forgotten), including its attachment blobs. */
export async function deleteQuote(siteId: string, quoteId: string): Promise<void> {
  const { user } = await requirePermission(siteId, "quotes.manage");
  const [row] = await db
    .delete(quoteRequests)
    .where(and(eq(quoteRequests.id, quoteId), eq(quoteRequests.siteId, siteId)))
    .returning({ name: quoteRequests.name, attachments: quoteRequests.attachments });

  if (row) {
    await deleteAttachmentBlobs(row.attachments);
    const t = await getT();
    await logActivity({
      userId: user.id,
      userEmail: user.email,
      siteId,
      action: "quotes.delete",
      detail: t(`Raderade förfrågan från ${row.name}`, `Deleted the request from ${row.name}`),
    });
  }
  revalidatePath(`/admin/sites/${siteId}/forfragningar`, "layout");
  redirect(`/admin/sites/${siteId}/forfragningar?deleted=1`);
}
