"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireEntityAction } from "@/lib/permissions/content-guard";
import { triggerSiteRevalidation } from "@/lib/revalidate";
import { logActivity } from "@/lib/audit";
import { getDraft, getDraftMode, loadLive, saveEntity, type LiveEntity } from "@/lib/content/store";
import { servicesEntityId, type ServiceItem, type ServicesData } from "@/lib/content/model";
import { hasPublishRight, type SiteAccessDetails } from "@/lib/permissions/guard";
import { getT } from "@/lib/ui-lang-server";

/**
 * Tjänster & priser. Hela listan är en enhet (docs/RELEASE-1.0.md fas 1):
 * varje åtgärd räknar fram den nya listan och sparar den via
 * lib/content/store.ts — live (+ revision) när utkastläget är av, annars i
 * utkastet, som då är utgångsläget för nästa åtgärd.
 */

function readString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function servicesRef(siteId: string) {
  return { siteId, type: "services" as const, entityId: servicesEntityId(siteId) };
}

/** Listan som användaren ser: utkastet (i utkastläge) eller live. */
async function currentList(siteId: string): Promise<{ draftMode: boolean; live: LiveEntity<"services">; items: ServiceItem[] }> {
  const ref = servicesRef(siteId);
  const t = await getT();
  const [draftMode, live] = await Promise.all([getDraftMode(siteId), loadLive(ref, t)]);
  if (!live) throw new Error("Tjänsterna kunde inte läsas.");
  const draft = draftMode ? await getDraft(ref) : null;
  return { draftMode, live, items: (draft?.data ?? live.data).items };
}

async function saveList(
  siteId: string,
  access: SiteAccessDetails,
  current: { draftMode: boolean; live: LiveEntity<"services"> },
  items: ServiceItem[],
): Promise<void> {
  const next: ServicesData = { items };
  const result = await saveEntity(servicesRef(siteId), next, {
    draftMode: current.draftMode,
    actor: { userId: access.user.id, email: access.user.email, t: await getT() },
    canPublish: hasPublishRight(access),
    live: current.live,
  });
  if (!result.ok) throw new Error(result.error);
  revalidatePath(`/admin/sites/${siteId}`, "layout");
  if (!current.draftMode) await triggerSiteRevalidation(siteId);
}

/** Adds a new blank service at the end of the list, ready for inline editing. */
export async function createService(siteId: string): Promise<void> {
  const access = await requireEntityAction(siteId, { type: "services" }, "save");
  const { user } = access;
  const current = await currentList(siteId);
  const t = await getT();

  await saveList(siteId, access, current, [
    ...current.items,
    { id: randomUUID(), title: t("Ny tjänst", "New service"), description: "", price: "", visible: true },
  ]);

  if (!current.draftMode) {
    await logActivity({
      userId: user.id,
      userEmail: user.email,
      siteId,
      action: "services.create",
      detail: t("Lade till en ny tjänst", "Added a new service"),
    });
  }
  redirect(`/admin/sites/${siteId}/services`);
}

/** Saves the inline-edited fields for one service row. */
export async function updateService(
  siteId: string,
  serviceId: string,
  formData: FormData,
): Promise<void> {
  const access = await requireEntityAction(siteId, { type: "services" }, "save");
  const { user } = access;

  const t = await getT();
  const title = readString(formData, "title") || t("Namnlös tjänst", "Untitled service");
  const description = readString(formData, "description") || null;
  const price = readString(formData, "price") || null;
  const visible = formData.get("visible") === "on";

  const current = await currentList(siteId);
  if (current.items.some((item) => item.id === serviceId)) {
    await saveList(
      siteId,
      access,
      current,
      current.items.map((item) => (item.id === serviceId ? { ...item, title, description, price, visible } : item)),
    );
    if (!current.draftMode) {
      await logActivity({
        userId: user.id,
        userEmail: user.email,
        siteId,
        action: "services.update",
        detail: t(`Uppdaterade tjänsten "${title}"`, `Updated the service "${title}"`),
      });
    }
  }
  redirect(`/admin/sites/${siteId}/services`);
}

export async function deleteService(siteId: string, serviceId: string): Promise<void> {
  const access = await requireEntityAction(siteId, { type: "services" }, "save");
  const { user } = access;
  const current = await currentList(siteId);
  const existing = current.items.find((item) => item.id === serviceId);

  if (existing) {
    await saveList(
      siteId,
      access,
      current,
      current.items.filter((item) => item.id !== serviceId),
    );
    if (!current.draftMode) {
      const t = await getT();
      await logActivity({
        userId: user.id,
        userEmail: user.email,
        siteId,
        action: "services.delete",
        detail: t(`Tog bort tjänsten "${existing.title}"`, `Deleted the service "${existing.title}"`),
      });
    }
  }
  redirect(`/admin/sites/${siteId}/services`);
}

/** Swaps the service with the previous/next one so the row moves up/down one step. */
export async function moveService(
  siteId: string,
  serviceId: string,
  direction: "up" | "down",
): Promise<void> {
  const access = await requireEntityAction(siteId, { type: "services" }, "save");
  const { user } = access;
  const current = await currentList(siteId);

  const index = current.items.findIndex((item) => item.id === serviceId);
  const swapIndex = direction === "up" ? index - 1 : index + 1;

  if (index !== -1 && swapIndex >= 0 && swapIndex < current.items.length) {
    const items = [...current.items];
    [items[index], items[swapIndex]] = [items[swapIndex], items[index]];
    await saveList(siteId, access, current, items);
  }

  redirect(`/admin/sites/${siteId}/services`);
}
