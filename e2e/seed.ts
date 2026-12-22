/**
 * Seed för e2e-harnessen (e2e/run.mjs) — körs mot den lokala testdatabasen,
 * aldrig mot något annat. Skapar:
 *
 *   - tre sajter: "E2E Testsajt" (e2e-main, med sidor/block/inlägg/tjänster/SEO och
 *     revalidate-/preview-adress till kundsajt-fixturen), "Annan kunds sajt"
 *     (e2e-annan, för tenant-isolering) och "Låst sajt" (e2e-last, för betalstatus-
 *     scenariot),
 *   - konton admin / ägare / redaktör (+ ägare för de två andra sajterna) med
 *     slumpade lösenord, alla med bekräftad e-post,
 *   - betalkonton `active` för alla ägare (så att låsningen, som harnessen slår på,
 *     inte stänger något förrän ett scenario ändrar det),
 *   - en API-nyckel per sajt (klartexten finns bara i utfilen).
 *
 * Indata (miljö): DATABASE_URL, DATABASE_DRIVER=pg, E2E_SITE_ORIGIN, E2E_FIXTURES_FILE.
 * Utdata: JSON-filen E2E_FIXTURES_FILE (ids, e-post, lösenord, nycklar) — ligger bara
 * i den temporära körkatalogen och checkas aldrig in.
 *
 * De fixture-skript som redan finns i scripts/ (e2e-fixtures.ts m.fl.) är skrivna för
 * produktionssajten "e2e-test" (slumpat lösenord per körning, redaktörsroll, ingen
 * bekräftad e-post) och går inte att importera (de kör main() direkt) — här används
 * i stället samma hjälpare som de (lib/api-keys) och samma mönster som
 * scripts/seed-preview-local.ts.
 */
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import bcrypt from "bcryptjs";
import { db } from "../lib/db";
import { apiKeys, billingAccounts, blocks, memberships, pages, posts, seoMeta, services, sites, users } from "../lib/db/schema";
import { apiKeyColumns, generateApiKey } from "../lib/api-keys";

const origin = process.env.E2E_SITE_ORIGIN ?? "";
const outFile = process.env.E2E_FIXTURES_FILE ?? "";
if (!origin || !outFile) throw new Error("E2E_SITE_ORIGIN och E2E_FIXTURES_FILE krävs.");
if (process.env.DATABASE_DRIVER !== "pg" || !/^postgres:\/\/[^@]+@(127\.0\.0\.1|localhost)[:/]/.test(process.env.DATABASE_URL ?? "")) {
  throw new Error("e2e/seed.ts körs bara mot en lokal Postgres (DATABASE_DRIVER=pg, DATABASE_URL på loopback).");
}

const secret = () => randomBytes(12).toString("base64url");

type Account = { email: string; name: string; role: "admin" | "customer"; password: string; id: string };

async function account(email: string, name: string, role: "admin" | "customer"): Promise<Account> {
  const password = secret();
  const [row] = await db
    .insert(users)
    .values({ email, name, role, passwordHash: await bcrypt.hash(password, 10), emailVerifiedAt: new Date() })
    .returning({ id: users.id });
  return { email, name, role, password, id: row.id };
}

async function activeBilling(userId: string) {
  const inAYear = new Date(Date.now() + 365 * 86_400_000);
  await db.insert(billingAccounts).values({
    userId,
    status: "active",
    plan: "studio",
    interval: "month",
    trialEndsAt: new Date(Date.now() - 86_400_000),
    currentPeriodEnd: inAYear,
  });
}

async function site(values: { name: string; slug: string; ownerId: string; extra?: Partial<typeof sites.$inferInsert> }) {
  const [row] = await db
    .insert(sites)
    .values({ name: values.name, slug: values.slug, createdByUserId: values.ownerId, ...values.extra })
    .returning({ id: sites.id });
  await db.insert(memberships).values({ userId: values.ownerId, siteId: row.id, role: "owner" });
  const apiKey = generateApiKey();
  await db.insert(apiKeys).values({ siteId: row.id, name: "E2E", ...apiKeyColumns(apiKey) });
  return { id: row.id, slug: values.slug, apiKey };
}

type BlockSeed = { key: string; type: "text" | "richtext" | "image"; label: string; value: string; alt?: string };

async function page(siteId: string, slug: string, title: string, sortOrder: number, blockSeeds: BlockSeed[]) {
  const [row] = await db.insert(pages).values({ siteId, slug, title, sortOrder }).returning({ id: pages.id });
  const ids: Record<string, string> = {};
  for (const [index, b] of blockSeeds.entries()) {
    const [blockRow] = await db
      .insert(blocks)
      .values({ siteId, pageId: row.id, key: b.key, type: b.type, label: b.label, value: b.value, alt: b.alt ?? null, sortOrder: index })
      .returning({ id: blocks.id });
    ids[b.key] = blockRow.id;
  }
  return { id: row.id, blocks: ids };
}

async function main() {
  const admin = await account("admin@e2e.test", "E2E Admin", "admin");
  const owner = await account("agare@e2e.test", "E2E Ägare", "customer");
  const editor = await account("redaktor@e2e.test", "E2E Redaktör", "customer");
  const annanOwner = await account("annan@e2e.test", "Annan Kund", "customer");
  const lastOwner = await account("last@e2e.test", "Låst Kund", "customer");
  for (const a of [owner, annanOwner, lastOwner]) await activeBilling(a.id);

  // --- huvudsajten ---------------------------------------------------------
  const main = await site({
    name: "E2E Testsajt",
    slug: "e2e-main",
    ownerId: owner.id,
    extra: { revalidateUrl: `${origin}/api/sitecms/revalidate`, previewUrl: origin },
  });
  await db.insert(memberships).values({ userId: editor.id, siteId: main.id, role: "editor" });

  const home = await page(main.id, "home", "Startsida", 0, [
    { key: "hero.title", type: "text", label: "Rubrik", value: "Välkommen till E2E-sajten" },
    { key: "hero.subtitle", type: "text", label: "Underrubrik", value: "Startvärde för underrubriken" },
    { key: "hero.image", type: "image", label: "Hero-bild", value: "/placeholder.svg", alt: "Startbild" },
    { key: "intro.body", type: "richtext", label: "Ingress", value: "Vi är **testföretaget**.\n\n- Punkt ett\n- Punkt två" },
  ]);
  const about = await page(main.id, "om-oss", "Om oss", 1, [
    { key: "om.title", type: "text", label: "Rubrik", value: "Om oss i testläge" },
    { key: "om.body", type: "richtext", label: "Text", value: "Grundat **2026** i en container." },
  ]);

  const [publishedPost] = await db
    .insert(posts)
    .values({
      siteId: main.id,
      slug: "valkommen",
      title: "Välkommen till bloggen",
      excerpt: "Första publicerade inlägget.",
      body: "Det här är **första** inlägget.",
      published: true,
      publishedAt: new Date(),
    })
    .returning({ id: posts.id });
  const [draftPost] = await db
    .insert(posts)
    .values({ siteId: main.id, slug: "utkast", title: "Ett utkast", excerpt: "Syns inte.", body: "Hemligt utkast.", published: false })
    .returning({ id: posts.id });

  const serviceIds: string[] = [];
  for (const [index, s] of [
    { title: "Takläggning", description: "Nytt tak, fast pris", price: "Från 15 000 kr", visible: true },
    { title: "Fasadmålning", description: "Hela huset", price: "Offert", visible: true },
    { title: "Dold tjänst", description: "Ska inte synas", price: "0 kr", visible: false },
  ].entries()) {
    const [row] = await db.insert(services).values({ siteId: main.id, sortOrder: index, ...s }).returning({ id: services.id });
    serviceIds.push(row.id);
  }

  const [seoHome] = await db
    .insert(seoMeta)
    .values({ siteId: main.id, pageSlug: "home", title: "E2E SEO-titel", description: "E2E SEO-beskrivning för startsidan" })
    .returning({ id: seoMeta.id });

  // --- annan kunds sajt (tenant-isolering) ---------------------------------
  const annan = await site({ name: "Annan kunds sajt", slug: "e2e-annan", ownerId: annanOwner.id });
  await page(annan.id, "home", "Startsida", 0, [
    { key: "hero.title", type: "text", label: "Rubrik", value: "HEMLIGT-INNEHALL-ANNAN-SAJT" },
  ]);

  // --- låst sajt (betalstatus ändras av scenariot) -------------------------
  const last = await site({ name: "Låst sajt", slug: "e2e-last", ownerId: lastOwner.id });
  // En medlem till: annars vore kontot berättigat till gratisnivån Hobby och aldrig låst.
  const medlem = await account("medlem@e2e.test", "Medlem På Låst", "customer");
  await db.insert(memberships).values({ userId: medlem.id, siteId: last.id, role: "editor" });
  const lastHome = await page(last.id, "home", "Startsida", 0, [
    { key: "hero.title", type: "text", label: "Rubrik", value: "Innehåll som lever på låst sajt" },
  ]);
  await db.insert(posts).values({
    siteId: last.id,
    slug: "last-post",
    title: "Inlägg på låst sajt",
    body: "Syns i API:t.",
    published: true,
    publishedAt: new Date(),
  });

  const out = {
    accounts: { admin, owner, editor, annanOwner, lastOwner },
    main: { ...main, home, about, posts: { published: publishedPost.id, draft: draftPost.id }, serviceIds, seoHomeId: seoHome.id },
    annan,
    last: { ...last, home: lastHome },
  };
  writeFileSync(outFile, JSON.stringify(out, null, 2), { mode: 0o600 });
  console.log(`[seed] klart — 3 sajter, 5 konton → ${outFile}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
