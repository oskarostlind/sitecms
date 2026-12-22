"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { apiKeys, memberships, pages, sites } from "@/lib/db/schema";
import { requireUser, requireSiteOwner } from "@/lib/guard";
import { requireSiteOwnerWrite } from "@/lib/billing/guard";
import { accountTrialEnd, canCreateSite, countPayerSites, getBillingState } from "@/lib/billing/access";
import { billingEnforced } from "@/lib/billing/stripe";
import { logActivity } from "@/lib/audit";
import { slugify } from "@/components/content/slugify";
import { apiKeyColumns, generateApiKey } from "@/lib/api-keys";
import { setReveal } from "@/lib/reveal-flash";
import { revalidateUrlForDomain, revalidateUrlProblem } from "@/lib/webhook-url";
import { normalizePreviewUrl, previewUrlProblem } from "@/lib/preview";
import { getT } from "@/lib/ui-lang-server";

function readString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/** 48 hex characters (24 random bytes) for the higher-value revalidate secret. */
function generateRevalidateSecret(): string {
  return randomBytes(24).toString("hex");
}

/** Finds a site slug that is free, appending -2, -3, ... on collision. */
async function uniqueSiteSlug(base: string, excludeId?: string): Promise<string> {
  let candidate = base;
  let attempt = 2;

  for (;;) {
    const conflicts = await db
      .select({ id: sites.id })
      .from(sites)
      .where(eq(sites.slug, candidate))
      .limit(1);

    if (conflicts.length === 0 || conflicts[0].id === excludeId) {
      return candidate;
    }

    candidate = `${base}-${attempt}`;
    attempt += 1;
  }
}

/**
 * Where the site-settings actions redirect back to. Forms on the integration
 * page send a hidden `returnTo=integration`; everything else keeps going to
 * /installningar. Only known sub-pages are accepted (no open redirect).
 */
function settingsPath(siteId: string, formData?: FormData): string {
  const returnTo = formData ? readString(formData, "returnTo") : "";
  const section = returnTo === "integration" ? "integration" : "installningar";
  return `/admin/sites/${siteId}/${section}`;
}

function buildQuery(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) search.set(key, value);
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

/**
 * Creates a new tenant site: the site row itself, a default "home" page, and
 * one API key. When a domain is given, the revalidate URL is set right away to
 * https://<domain>/api/sitecms/revalidate (what `npx sitecms-next init`
 * creates), so content changes reach the site without a manual step. No
 * revalidate secret is generated any more — the webhook is signed with the
 * site's API keys (lib/webhook.ts). Any logged-in user may create a site (self-service) and
 * becomes its owner via an owner-membership. The freshly created API key is
 * handed to /admin/sites/new through the encrypted one-time reveal cookie
 * (never the URL) so the page can show it exactly once; only its hash is
 * stored.
 */
export async function createSite(formData: FormData): Promise<void> {
  const user = await requireUser();

  // Betalning (docs/BILLING.md): låst konto eller full plan → ingen ny sajt.
  // Admin är alltid undantagen; utan Stripe-nycklar gäller ingen gräns.
  if (billingEnforced() && user.role !== "admin") {
    let verdict: ReturnType<typeof canCreateSite> = { ok: true };
    try {
      const [state, owned] = await Promise.all([getBillingState(user.id), countPayerSites(user.id)]);
      verdict = canCreateSite(state, owned);
    } catch (err) {
      // Fail-open: en trasig betalningsdel ska inte hindra någon från att skapa en sajt.
      console.error("createSite: kunde inte läsa betalstatus", err instanceof Error ? err.message : err);
    }
    if (!verdict.ok) {
      redirect(`/admin/sites/new?error=${verdict.reason === "locked" ? "locked" : "site-limit"}`);
    }
  }

  const name = readString(formData, "name");
  const slugInput = readString(formData, "slug");
  const domain = readString(formData, "domain") || null;

  if (!name) {
    redirect("/admin/sites/new?error=missing");
  }

  const baseSlug = slugify(slugInput || name);
  if (!baseSlug) {
    redirect("/admin/sites/new?error=invalid-slug");
  }
  const slug = await uniqueSiteSlug(baseSlug);

  const revalidateUrl = revalidateUrlForDomain(domain);

  // Sajtens egen provperiodsgräns = skaparens (betalansvariges). Admin-sajter
  // har ingen betalansvarig. Se lib/billing/rules.ts siteBillingState.
  let billingTrialEndsAt: Date | null = null;
  if (user.role !== "admin") {
    try {
      billingTrialEndsAt = await accountTrialEnd(user.id);
    } catch (err) {
      // Fylls i lat av lib/billing/access.ts om det misslyckas här.
      console.error("createSite: kunde inte läsa provperioden", err instanceof Error ? err.message : err);
    }
  }

  const [site] = await db
    .insert(sites)
    // Nya sajter startar i utkastläge (docs/RELEASE-1.0.md fas 1); befintliga påverkas inte.
    .values({ name, slug, domain, revalidateUrl, createdByUserId: user.id, billingTrialEndsAt, draftMode: true })
    .returning();

  // The creator owns the site. Admins already see every site; the membership
  // is still written so ownership survives a later role change.
  await db.insert(memberships).values({ userId: user.id, siteId: site.id, role: "owner" });

  const t = await getT();
  await db.insert(pages).values({
    siteId: site.id,
    slug: "home",
    title: t("Startsida", "Home"),
    sortOrder: 0,
  });

  const apiKeyValue = generateApiKey();
  await db.insert(apiKeys).values({
    siteId: site.id,
    ...apiKeyColumns(apiKeyValue),
    name: t("Standardnyckel", "Default key"),
  });

  await logActivity({
    userId: user.id,
    userEmail: user.email,
    siteId: site.id,
    action: "sites.create",
    detail: t(`Skapade sajten "${name}"`, `Created the site "${name}"`),
  });

  // Sidomenyns sajtväljare (AdminShell) läser sajtlistan från layouten —
  // se till att den är färsk nästa gång admin-trädet renderas.
  revalidatePath("/admin", "layout");

  await setReveal({ scope: "new-site", siteId: site.id, siteName: name, apiKey: apiKeyValue });

  redirect(
    `/admin/sites/new${buildQuery({
      created: "1",
      siteId: site.id,
    })}`,
  );
}

/**
 * Updates the editable settings for a site (name, domain, revalidate URL,
 * notify e-mail). Only fields that are present in the submitted form are
 * written, so a form that edits a subset (e.g. the revalidate URL on the
 * integration page) never blanks the others.
 *
 * When the domain goes from empty to a value and no revalidate URL is set
 * (neither in the form nor on the site), the standard
 * https://<domain>/api/sitecms/revalidate is filled in. An existing revalidate
 * URL is never overwritten automatically.
 *
 * A new revalidate URL is validated (revalidateUrlProblem): http(s) only, no
 * credentials, no localhost/private IP literal. Errors redirect back with
 * `?error=revalidate-url-…`.
 *
 * "Adress för förhandsgranskning" (`previewUrl`, live preview) must be
 * https:// or http://localhost[:port] (previewUrlProblem); empty clears it.
 * Errors redirect back with `?error=preview-url-invalid`.
 */
export async function updateSiteSettings(siteId: string, formData: FormData): Promise<void> {
  const user = await requireSiteOwnerWrite(siteId);

  const name = readString(formData, "name");
  const domain = readString(formData, "domain") || null;
  let revalidateUrl = readString(formData, "revalidateUrl") || null;
  const notifyEmail = readString(formData, "notifyEmail") || null;
  const previewUrlInput = readString(formData, "previewUrl");

  if (!name) {
    redirect(`${settingsPath(siteId, formData)}?error=missing`);
  }
  if (notifyEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(notifyEmail)) {
    redirect(`${settingsPath(siteId, formData)}?error=notify-email`);
  }
  if (previewUrlInput) {
    const problem = previewUrlProblem(previewUrlInput);
    if (problem) {
      redirect(`${settingsPath(siteId, formData)}?error=${problem}`);
    }
  }

  const [current] = await db
    .select({ domain: sites.domain, revalidateUrl: sites.revalidateUrl })
    .from(sites)
    .where(eq(sites.id, siteId))
    .limit(1);

  const hasDomainField = formData.has("domain");
  const hasRevalidateField = formData.has("revalidateUrl");

  // Ett NYTT värde måste vara en publik http(s)-adress utan inloggningsuppgifter
  // (SSRF-skydd; DNS kontrolleras dessutom vid varje anrop i lib/webhook-http.ts).
  // Ett oförändrat värde godtas som det är, så att befintliga sajter alltid kan
  // spara sina övriga inställningar.
  if (hasRevalidateField && revalidateUrl && revalidateUrl !== (current?.revalidateUrl ?? "").trim()) {
    const problem = revalidateUrlProblem(revalidateUrl);
    if (problem) {
      redirect(`${settingsPath(siteId, formData)}?error=${problem}`);
    }
  }

  let autoRevalidateUrl = false;
  if (
    hasDomainField &&
    domain &&
    !current?.domain?.trim() &&
    !revalidateUrl &&
    !current?.revalidateUrl?.trim()
  ) {
    const suggested = revalidateUrlForDomain(domain);
    if (suggested) {
      revalidateUrl = suggested;
      autoRevalidateUrl = true;
    }
  }

  const update: Partial<typeof sites.$inferInsert> = { name, updatedAt: new Date() };
  if (hasDomainField) update.domain = domain;
  if (hasRevalidateField || autoRevalidateUrl) update.revalidateUrl = revalidateUrl;
  if (formData.has("notifyEmail")) update.notifyEmail = notifyEmail;
  if (formData.has("previewUrl")) update.previewUrl = previewUrlInput ? normalizePreviewUrl(previewUrlInput) : null;

  await db.update(sites).set(update).where(eq(sites.id, siteId));

  const t = await getT();
  await logActivity({
    userId: user.id,
    userEmail: user.email,
    siteId,
    action: "sites.update",
    detail: autoRevalidateUrl
      ? t(
          `Uppdaterade inställningarna för "${name}" (revalidate-URL satt till ${revalidateUrl})`,
          `Updated the settings for "${name}" (revalidate URL set to ${revalidateUrl})`,
        )
      : t(`Uppdaterade inställningarna för "${name}"`, `Updated the settings for "${name}"`),
  });

  revalidatePath(`/admin/sites/${siteId}`, "layout");
  revalidatePath("/admin", "layout");

  redirect(`${settingsPath(siteId, formData)}?success=1`);
}

/**
 * Regenerates the on-demand revalidation secret for a site. The old secret
 * stops working immediately — any customer-site webhook still configured
 * with it will start failing until it's updated with the new value, which is
 * shown once via the encrypted reveal cookie (never in the URL).
 */
export async function regenerateRevalidateSecret(siteId: string, formData?: FormData): Promise<void> {
  const user = await requireSiteOwnerWrite(siteId);

  const newSecret = generateRevalidateSecret();

  await db
    .update(sites)
    .set({ revalidateSecret: newSecret, updatedAt: new Date() })
    .where(eq(sites.id, siteId));

  const t = await getT();
  await logActivity({
    userId: user.id,
    userEmail: user.email,
    siteId,
    action: "sites.secret_regenerate",
    detail: t("Genererade en ny revalidate-hemlighet (den gamla slutade fungera)", "Generated a new revalidate secret (the old one stopped working)"),
  });

  await setReveal({ scope: `site:${siteId}`, revalidateSecret: newSecret });
  redirect(settingsPath(siteId, formData));
}

/** Creates a new API key for a site. Shown once via the reveal cookie; only the hash is stored. */
export async function createApiKey(siteId: string, formData: FormData): Promise<void> {
  const user = await requireSiteOwnerWrite(siteId);

  const t = await getT();
  const name = readString(formData, "name") || t("Namnlös nyckel", "Unnamed key");
  const keyValue = generateApiKey();

  await db.insert(apiKeys).values({ siteId, ...apiKeyColumns(keyValue), name });

  await logActivity({
    userId: user.id,
    userEmail: user.email,
    siteId,
    action: "apikeys.create",
    detail: t(`Skapade API-nyckeln "${name}"`, `Created the API key "${name}"`),
  });

  revalidatePath(`/admin/sites/${siteId}/installningar`);
  revalidatePath(`/admin/sites/${siteId}/integration`);

  await setReveal({ scope: `site:${siteId}`, apiKey: keyValue, apiKeyName: name });
  redirect(settingsPath(siteId, formData));
}

/**
 * Deletes an API key. Any integration still using it will immediately stop
 * being able to authenticate — the settings page warns about this before
 * the confirm dialog fires.
 */
export async function deleteApiKey(siteId: string, keyId: string, formData?: FormData): Promise<void> {
  // Att ta bort åtkomst (t.ex. en läckt nyckel) är tillåtet även på en låst sajt (docs/BILLING.md).
  const user = await requireSiteOwner(siteId);

  const [existing] = await db
    .select({ name: apiKeys.name })
    .from(apiKeys)
    .where(and(eq(apiKeys.id, keyId), eq(apiKeys.siteId, siteId)))
    .limit(1);

  await db.delete(apiKeys).where(and(eq(apiKeys.id, keyId), eq(apiKeys.siteId, siteId)));

  if (existing) {
    const t = await getT();
    await logActivity({
      userId: user.id,
      userEmail: user.email,
      siteId,
      action: "apikeys.delete",
      detail: t(`Tog bort API-nyckeln "${existing.name}"`, `Deleted the API key "${existing.name}"`),
    });
  }

  revalidatePath(`/admin/sites/${siteId}/installningar`);
  revalidatePath(`/admin/sites/${siteId}/integration`);

  redirect(`${settingsPath(siteId, formData)}?deleted=1`);
}

/**
 * Removes a site permanently (pages, blocks, posts, services, media rows,
 * API keys, memberships and invitations cascade via the FKs). Only admins
 * and owners may do this, and the form must repeat the site's name exactly
 * so a stray click can never wipe a customer's content. Uploaded files in
 * Vercel Blob are left as-is (harmless orphans).
 */
export async function removeSite(siteId: string, formData: FormData): Promise<void> {
  const user = await requireSiteOwner(siteId);

  const [site] = await db.select({ name: sites.name }).from(sites).where(eq(sites.id, siteId)).limit(1);
  if (!site) {
    redirect("/admin?list=1");
  }

  const confirmName = readString(formData, "confirmName");
  if (confirmName !== site.name) {
    redirect(`/admin/sites/${siteId}/installningar?error=confirm-name`);
  }

  await db.delete(sites).where(eq(sites.id, siteId));

  const t = await getT();

  await logActivity({
    userId: user.id,
    userEmail: user.email,
    siteId: null,
    action: "sites.delete",
    detail: t(`Tog bort sajten "${site.name}" med allt innehåll`, `Deleted the site "${site.name}" and all its content`),
  });

  revalidatePath("/admin", "layout");
  redirect(`/admin?list=1&removedSite=${encodeURIComponent(site.name)}`);
}
