/**
 * Tester för lib/content/store.ts (utkast, publicering, historik,
 * schemaläggning) mot en riktig Postgres:
 *
 *   DATABASE_DRIVER=pg DATABASE_URL=postgres://… npm run test:content:db
 *
 * Kräver att drizzle-manual/0013_content_drafts.sql är körd. Skapar två egna
 * testsajter och en testanvändare och tar bort dem efteråt. Täcker:
 * direktläge (live + revision + baslinje), utkastläge (live orört),
 * publicering (atomisk, utkastet borta), konflikt + Publicera ändå,
 * förkasta, schemaläggning + publishDue + lat publicering, låst sajt
 * (via billingEnforced = av → aldrig låst, så bara vägen testas), återställ i
 * båda lägena, tjänstelistan, SEO, tenant-isolering, content-API:ts lata
 * publicering och förhandsgranskningens utkast, rensning av revisioner.
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import assert from "node:assert/strict";
import { and, eq, inArray, is, sql } from "drizzle-orm";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import { Client as PgClient } from "pg";
import { db } from "../lib/db";
import {
  apiKeys,
  auditLogs,
  blocks,
  collections,
  contentDrafts,
  contentRevisions,
  contentTranslations,
  entries,
  memberships,
  pages,
  posts,
  publishRequests,
  seoMeta,
  services,
  siteRoles,
  sites,
  users,
} from "../lib/db/schema";
import { deleteEntry, publishEntry, saveEntry, unpublishEntry } from "../lib/collections/store";
import { getCollectionByKey } from "../lib/collections/queries";
import type { CollectionField } from "../lib/collections/types";
import type { EntryDocumentData } from "../lib/content/model";
import { apiKeyColumns, generateApiKey } from "../lib/api-keys";
import {
  cancelSchedule,
  discardDraft,
  getDraft,
  getEditorState,
  hasDueDrafts,
  listRevisions,
  loadLive,
  publishDraft,
  publishDue,
  publishDueLazily,
  pruneRevisions,
  restoreRevision,
  saveEntity,
  scheduleDraft,
  type Actor,
} from "../lib/content/store";
import { applyPagePatch, type PageData, type PostData, type ServicesData } from "../lib/content/model";
import { GET as keyContentGET } from "../app/api/v1/site/content/route";
import { GET as keyPostsGET } from "../app/api/v1/site/posts/route";
import { GET as keyEntriesGET } from "../app/api/v1/site/collections/[key]/route";
import { GET as keyEntryGET } from "../app/api/v1/site/collections/[key]/[slugOrId]/route";

const SLUG_A = "content-test-a";
const SLUG_B = "content-test-b";
const EMAIL = "content-test@sitecms.local";
const EMAIL_WRITER = "content-test-skribent@sitecms.local";

/**
 * Antal frågor som väntar på ett lås just nu. Egen anslutning ur poolen
 * (autocommit): pg_stat_activity läses som en ögonblicksbild per
 * transaktion, så frågan får inte ställas i en öppen transaktion.
 */
async function lockWaiters(): Promise<number> {
  const result = await db.execute(
    sql`select count(*)::int as n from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock' and pid <> pg_backend_pid()`,
  );
  const rows = (Array.isArray(result) ? result : (result as unknown as { rows: { n: number }[] }).rows) as { n: number }[];
  return Number(rows[0]?.n ?? 0);
}

let passed = 0;
async function test(name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ ${name}`);
    throw err;
  }
}

/** Baslinjerevision för en enhet (som när ett inlägg skapas i panelen). */
async function recordRevisionForTest(ref: { siteId: string; type: "post"; entityId: string }) {
  const { recordRevision } = await import("../lib/content/store");
  await recordRevision(ref, "direct", null);
}

async function setSiteDraftMode(siteId: string, on: boolean) {
  await db.update(sites).set({ draftMode: on }).where(eq(sites.id, siteId));
}

async function cleanup() {
  const old = await db.select({ id: sites.id }).from(sites).where(inArray(sites.slug, [SLUG_A, SLUG_B]));
  // Egna roller är NO ACTION mot medlemskap: ta medlemskapen först.
  if (old.length) await db.delete(memberships).where(inArray(memberships.siteId, old.map((s) => s.id)));
  if (old.length) await db.delete(sites).where(inArray(sites.id, old.map((s) => s.id)));
  await db.delete(users).where(inArray(users.email, [EMAIL, EMAIL_WRITER]));
}

async function main() {
  if (process.env.DATABASE_DRIVER !== "pg") {
    console.log("Hoppar över: kräver DATABASE_DRIVER=pg och en lokal Postgres.");
    return;
  }
  await cleanup();

  const [user] = await db.insert(users).values({ email: EMAIL, name: "Testare" }).returning();
  const actor: Actor = { userId: user.id, email: user.email };
  const [siteA] = await db.insert(sites).values({ name: "Innehållstest A", slug: SLUG_A }).returning();
  const [siteB] = await db.insert(sites).values({ name: "Innehållstest B", slug: SLUG_B }).returning();
  // Förhandsgranskningen visar utkast efter sessionens användares behörighet: testaren är ägare på A.
  await db.insert(memberships).values({ userId: user.id, siteId: siteA.id, role: "owner" });
  const key = generateApiKey();
  await db.insert(apiKeys).values({ siteId: siteA.id, name: "t", ...apiKeyColumns(key) });

  const [pageA] = await db.insert(pages).values({ siteId: siteA.id, slug: "home", title: "Startsida" }).returning();
  await db.insert(blocks).values([
    { siteId: siteA.id, pageId: pageA.id, key: "hero.title", type: "text", value: "Välkommen", sortOrder: 0 },
    { siteId: siteA.id, pageId: pageA.id, key: "hero.image", type: "image", value: "https://x.se/a.jpg", alt: "Grävmaskin", sortOrder: 1 },
  ]);
  const pageRef = { siteId: siteA.id, type: "page" as const, entityId: pageA.id };

  const blockValue = async (k: string) =>
    (await db.select({ value: blocks.value }).from(blocks).where(and(eq(blocks.pageId, pageA.id), eq(blocks.key, k))))[0]?.value;

  console.log("direktläge (draft_mode av)");
  await test("Spara skriver live + baslinje (import) + revision direct", async () => {
    const live = (await loadLive(pageRef))!;
    const next = applyPagePatch(live.data, [{ key: "hero.title", value: "Hej direkt" }]);
    const result = await saveEntity(pageRef, next, { canPublish: true, draftMode: false, actor });
    assert.ok(result.ok && result.mode === "direct");
    assert.equal(await blockValue("hero.title"), "Hej direkt");
    const revs = await listRevisions(pageRef);
    assert.deepEqual(revs.map((r) => r.kind), ["direct", "import"]);
    assert.equal(await getDraft(pageRef), null);
  });

  console.log("utkastläge (draft_mode på)");
  let firstDraftBase: string | null = null;
  await test("Spara skriver bara utkastet, live orört", async () => {
    const { state } = await getEditorState(pageRef);
    const live = (await loadLive(pageRef))!;
    const next = applyPagePatch(live.data, [{ key: "hero.title", value: "Utkastrubrik" }]);
    const result = await saveEntity(pageRef, next, { canPublish: true, draftMode: true, actor, baseRevisionId: state.baseRevisionId });
    assert.ok(result.ok && result.mode === "draft");
    assert.equal(await blockValue("hero.title"), "Hej direkt");
    const draft = await getDraft(pageRef);
    assert.equal((draft?.data as PageData).blocks["hero.title"].value, "Utkastrubrik");
    firstDraftBase = draft!.baseRevisionId;
    assert.equal(firstDraftBase, state.baseRevisionId);
  });
  await test("content.draft_saved loggas högst en gång per 10 min", async () => {
    const live = (await loadLive(pageRef))!;
    await saveEntity(pageRef, applyPagePatch(live.data, [{ key: "hero.title", value: "Utkastrubrik 2" }]), { canPublish: true, draftMode: true, actor });
    const logs = await db.select().from(auditLogs).where(and(eq(auditLogs.siteId, siteA.id), eq(auditLogs.action, "content.draft_saved")));
    assert.equal(logs.length, 1);
  });
  await test("tillbaka till live-läget tar bort utkastet", async () => {
    const live = (await loadLive(pageRef))!;
    const result = await saveEntity(pageRef, live.data, { canPublish: true, draftMode: true, actor });
    assert.ok(result.ok && result.mode === "draft" && result.draft === null);
    assert.equal(await getDraft(pageRef), null);
  });
  await test("Publicera: live uppdateras, revision publish, utkastet borta", async () => {
    const live = (await loadLive(pageRef))!;
    await saveEntity(pageRef, applyPagePatch(live.data, [{ key: "hero.title", value: "Publicerad rubrik" }]), { canPublish: true, draftMode: true, actor });
    const result = await publishDraft(pageRef, { actor, skipRevalidate: true });
    assert.ok(result.ok, JSON.stringify(result));
    assert.equal(await blockValue("hero.title"), "Publicerad rubrik");
    assert.equal(await getDraft(pageRef), null);
    assert.equal((await listRevisions(pageRef))[0].kind, "publish");
  });
  await test("konflikt när någon annan publicerat emellan; Publicera ändå vinner", async () => {
    const stale = (await listRevisions(pageRef))[1].id; // en äldre revision som bas
    const live = (await loadLive(pageRef))!;
    await saveEntity(pageRef, applyPagePatch(live.data, [{ key: "hero.title", value: "Min version" }]), {
      canPublish: true,
      draftMode: true,
      actor,
      baseRevisionId: stale,
    });
    const conflict = await publishDraft(pageRef, { actor, skipRevalidate: true });
    assert.ok(!conflict.ok && conflict.code === "conflict");
    assert.ok(!conflict.ok && conflict.changes?.some((c) => c.field === "hero.title" && c.after === "Min version"));
    assert.equal(await blockValue("hero.title"), "Publicerad rubrik", "inget skrivet vid konflikt");
    const forced = await publishDraft(pageRef, { actor, force: true, skipRevalidate: true });
    assert.ok(forced.ok);
    assert.equal(await blockValue("hero.title"), "Min version");
  });
  await test("Förkasta tar bort utkastet utan att röra live", async () => {
    const live = (await loadLive(pageRef))!;
    await saveEntity(pageRef, applyPagePatch(live.data, [{ key: "hero.title", value: "Förkastas" }]), { canPublish: true, draftMode: true, actor });
    const result = await discardDraft(pageRef, actor);
    assert.ok(result.discarded);
    assert.equal(await blockValue("hero.title"), "Min version");
  });
  await test("två samtidiga publiceringar: bara en går igenom (unikt index på föregångaren)", async () => {
    const live = (await loadLive(pageRef))!;
    await saveEntity(pageRef, applyPagePatch(live.data, [{ key: "hero.title", value: "Samtidig" }]), { canPublish: true, draftMode: true, actor });
    const results = await Promise.all([
      publishDraft(pageRef, { actor, force: true, skipRevalidate: true }),
      publishDraft(pageRef, { actor, force: true, skipRevalidate: true }),
    ]);
    assert.equal(results.filter((r) => r.ok).length, 1, JSON.stringify(results));
    const revs = await listRevisions(pageRef);
    const parents = await db.select({ parent: contentRevisions.parentRevisionId }).from(contentRevisions).where(eq(contentRevisions.entityId, pageA.id));
    assert.equal(new Set(parents.map((p) => p.parent ?? "null")).size, revs.length, "kedjan har inga grenar");
  });
  await test("samtidiga publiceringar av samma utkast: aldrig två revisioner, även när den andra läser efter den första (10 rundor × 3)", async () => {
    for (let round = 0; round < 10; round += 1) {
      const live = (await loadLive(pageRef))!;
      await saveEntity(pageRef, applyPagePatch(live.data, [{ key: "hero.title", value: `Runda ${round}` }]), { canPublish: true, draftMode: true, actor });
      const before = (await listRevisions(pageRef)).length;
      // Förskjutna starter: den sista startar ofta efter att den första redan har skrivit.
      const results = await Promise.all(
        [0, 1, 2].map(async (i): Promise<Awaited<ReturnType<typeof publishDraft>>> => {
          if (i > 0) await new Promise((resolve) => setTimeout(resolve, i * 3));
          return publishDraft(pageRef, { actor, force: true, skipRevalidate: true });
        }),
      );
      assert.equal(results.filter((r) => r.ok).length, 1, `runda ${round}: ${JSON.stringify(results)}`);
      for (const r of results) if (!r.ok) assert.ok(r.code === "no-draft" || r.code === "conflict", `runda ${round}: ${JSON.stringify(r)}`);
      assert.equal((await listRevisions(pageRef)).length, before + 1, `runda ${round}: exakt en ny revision`);
      assert.equal(await getDraft(pageRef), null, `runda ${round}: utkastet är borta`);
      assert.equal(await blockValue("hero.title"), `Runda ${round}`);
    }
  });
  await test("granskning 2: en sparning medan publiceringen pågår försvinner inte, och den gamla versionen går inte live", async () => {
    // En annan anslutning sparar i utkastet och håller radlåset tills publiceringen
    // har hunnit läsa den gamla versionen och står och väntar på låset i claimDraft.
    let liveNow = (await loadLive(pageRef))!.data as PageData;
    const draftPayload = (value: string) => JSON.stringify(applyPagePatch(liveNow, [{ key: "hero.title", value }]));
    async function saveDuringPublish(publish: () => Promise<Awaited<ReturnType<typeof publishDraft>>>, newer: string) {
      const other = new PgClient({ connectionString: process.env.DATABASE_URL });
      await other.connect();
      try {
        await other.query("begin");
        await other.query("update content_drafts set data = $1::jsonb, updated_at = clock_timestamp() where site_id = $2 and entity_type = 'page' and entity_id = $3 and locale = ''", [
          draftPayload(newer),
          siteA.id,
          pageA.id,
        ]);
        const pending = publish();
        // Vänta tills publiceringen blockeras av radlåset (den har då läst den gamla versionen).
        for (let i = 0; i < 200; i += 1) {
          const waiting = await lockWaiters();
          if (waiting > 0) break;
          await new Promise((resolve) => setTimeout(resolve, 10));
        }
        await other.query("commit");
        return await pending;
      } finally {
        await other.end();
      }
    }

    // Manuell publicering → konflikt, den nyare sparningen ligger kvar som utkast, live orört.
    liveNow = (await loadLive(pageRef))!.data as PageData;
    const before = await blockValue("hero.title");
    await saveEntity(pageRef, applyPagePatch(liveNow, [{ key: "hero.title", value: "Gammal version" }]), { canPublish: true, draftMode: true, actor });
    const manual = await saveDuringPublish(() => publishDraft(pageRef, { actor, force: true, skipRevalidate: true }), "Nyare version");
    assert.ok(!manual.ok && manual.code === "conflict", JSON.stringify(manual));
    assert.equal(await blockValue("hero.title"), before, "den gamla versionen gick inte live");
    const kept = await getDraft(pageRef);
    assert.equal((kept?.data as PageData | null)?.blocks["hero.title"].value, "Nyare version", "sparningen finns kvar");

    // Schemalagd publicering → läser om och publicerar den nyare versionen.
    await scheduleDraft(pageRef, new Date(Date.now() + 5 * 60 * 1000), { actor });
    await saveEntity(pageRef, applyPagePatch(liveNow, [{ key: "hero.title", value: "Gammal schemalagd" }]), { canPublish: true, draftMode: true, actor });
    const later = new Date(Date.now() + 10 * 60 * 1000);
    const scheduled = await saveDuringPublish(
      () => publishDraft(pageRef, { actor, force: true, kind: "scheduled", skipRevalidate: true, now: later }),
      "Nyare schemalagd",
    );
    assert.ok(scheduled.ok, JSON.stringify(scheduled));
    assert.equal(await blockValue("hero.title"), "Nyare schemalagd");
    assert.equal(await getDraft(pageRef), null);
  });

  console.log("schemaläggning");
  await test("schemalägg kräver utkast och minst 2 min fram", async () => {
    const noDraft = await scheduleDraft(pageRef, new Date(Date.now() + 60 * 60 * 1000), { actor });
    assert.ok(!noDraft.ok && noDraft.code === "no-draft");
    const live = (await loadLive(pageRef))!;
    await saveEntity(pageRef, applyPagePatch(live.data, [{ key: "hero.title", value: "Schemalagd" }]), { canPublish: true, draftMode: true, actor });
    const tooSoon = await scheduleDraft(pageRef, new Date(Date.now() + 30 * 1000), { actor });
    assert.ok(!tooSoon.ok && tooSoon.code === "invalid");
    const ok = await scheduleDraft(pageRef, new Date(Date.now() + 60 * 60 * 1000), { actor });
    assert.ok(ok.ok);
    assert.equal(await hasDueDrafts(siteA.id), false);
  });
  await test("avbryt schemaläggning behåller utkastet", async () => {
    const result = await cancelSchedule(pageRef, actor);
    assert.ok(result.canceled);
    const draft = await getDraft(pageRef);
    assert.ok(draft && draft.scheduledAt === null);
  });
  await test("förfallet utkast publiceras av publishDue (kind scheduled)", async () => {
    await scheduleDraft(pageRef, new Date(Date.now() + 5 * 60 * 1000), { actor });
    // Flytta tiden: låtsas att det är 10 minuter senare.
    const later = new Date(Date.now() + 10 * 60 * 1000);
    assert.equal(await hasDueDrafts(siteA.id, later), true);
    const summary = await publishDue({ siteId: siteA.id, now: later });
    assert.equal(summary.published, 1);
    assert.equal(await blockValue("hero.title"), "Schemalagd");
    assert.equal((await listRevisions(pageRef))[0].kind, "scheduled");
    assert.equal(await getDraft(pageRef), null);
  });
  await test("lat publicering via content-API:t", async () => {
    const live = (await loadLive(pageRef))!;
    await saveEntity(pageRef, applyPagePatch(live.data, [{ key: "hero.title", value: "Lat" }]), { canPublish: true, draftMode: true, actor });
    await scheduleDraft(pageRef, new Date(Date.now() + 5 * 60 * 1000), { actor });
    await db.update(contentDrafts).set({ scheduledAt: new Date(Date.now() - 1000) }).where(eq(contentDrafts.siteId, siteA.id));
    const res = await keyContentGET(new Request("http://localhost/api/v1/site/content", { headers: { "x-api-key": key } }));
    const body = (await res.json()) as { pages: { blocks: { key: string; value: string }[] }[] };
    assert.equal(body.pages[0].blocks.find((b) => b.key === "hero.title")?.value, "Lat");
    assert.equal(await publishDueLazily(siteA.id), 0, "inget kvar");
  });
  await test("granskning 3: låsta sajter blockerar inte kön, ett utkast som aldrig kan publiceras stoppas (utkastet kvar)", async () => {
    await db.delete(contentDrafts).where(inArray(contentDrafts.siteId, [siteA.id, siteB.id]));
    const [pageB] = await db.insert(pages).values({ siteId: siteB.id, slug: "kö", title: "Kösida" }).returning();
    await db.insert(blocks).values({ siteId: siteB.id, pageId: pageB.id, key: "hero.title", type: "text", value: "B live", sortOrder: 0 });
    // En egen sida på sajt A (sist i ordningen) så att resten av testerna ser samma live-läge.
    const [pageQ] = await db.insert(pages).values({ siteId: siteA.id, slug: "ko-a", title: "Kösida A", sortOrder: 99 }).returning();
    await db.insert(blocks).values({ siteId: siteA.id, pageId: pageQ.id, key: "hero.title", type: "text", value: "A live", sortOrder: 0 });
    // Tider långt bak i tiden: inga andra testdata i databasen är förfallna "då".
    const at = (iso: string) => new Date(iso);
    const now = at("2001-06-01T00:00:00Z");
    await db.insert(contentDrafts).values([
      // Sajt B (låst) har de äldsta raderna.
      { siteId: siteB.id, entityType: "page", entityId: pageB.id, locale: "", data: { blocks: { "hero.title": { value: "B schemalagd" } } }, scheduledAt: at("2000-12-01T00:00:00Z") },
      { siteId: siteB.id, entityType: "services", entityId: siteB.id, locale: "", data: { items: [] }, scheduledAt: at("2000-12-02T00:00:00Z") },
      // Sajt A: ett utkast som aldrig går att publicera (oläsbart) och ett giltigt.
      { siteId: siteA.id, entityType: "seo", entityId: "home", locale: "", data: "inte ett SEO-utkast", scheduledAt: at("2001-01-01T00:00:00Z") },
      { siteId: siteA.id, entityType: "page", entityId: pageQ.id, locale: "", data: { blocks: { "hero.title": { value: "A schemalagd" } } }, scheduledAt: at("2001-01-02T00:00:00Z") },
    ]);
    await db.insert(seoMeta).values({ siteId: siteA.id, pageSlug: "home", title: "Gammal" }).onConflictDoNothing();
    const lockedB = async (id: string) => id === siteB.id;

    const first = await publishDue({ limit: 2, now, isLocked: lockedB });
    assert.equal(first.published, 1, JSON.stringify(first));
    assert.equal(first.stopped, 1);
    assert.equal(first.skippedLocked, 2);
    const [q] = await db.select({ value: blocks.value }).from(blocks).where(eq(blocks.pageId, pageQ.id));
    assert.equal(q.value, "A schemalagd", "sajt A:s giltiga utkast kom fram trots den låsta sajten");
    const stopped = await getDraft({ siteId: siteA.id, type: "seo", entityId: "home" });
    assert.ok(stopped, "utkastet som inte kan publiceras finns kvar");
    assert.equal(stopped.scheduledAt, null, "men är inte schemalagt längre");
    const logs = await db
      .select({ detail: auditLogs.detail })
      .from(auditLogs)
      .where(and(eq(auditLogs.siteId, siteA.id), eq(auditLogs.action, "content.schedule_canceled")));
    assert.ok(logs.some((l) => l.detail?.startsWith("Schemalagd publicering stoppades")), "aktivitetsrad");

    // Nästa körning: inget körs om; den låsta sajtens utkast väntar kvar schemalagda.
    const second = await publishDue({ limit: 2, now, isLocked: lockedB });
    assert.deepEqual([second.published, second.stopped, second.failed, second.skippedLocked], [0, 0, 0, 2]);
    const waiting = await db.select().from(contentDrafts).where(eq(contentDrafts.siteId, siteB.id));
    assert.equal(waiting.filter((d) => d.scheduledAt).length, 2);

    // Upplåst: utkasten publiceras.
    const unlocked = await publishDue({ limit: 2, now, isLocked: async () => false });
    assert.equal(unlocked.published, 2, JSON.stringify(unlocked));
    const [b] = await db.select({ value: blocks.value }).from(blocks).where(eq(blocks.pageId, pageB.id));
    assert.equal(b.value, "B schemalagd");
    await db.delete(contentDrafts).where(inArray(contentDrafts.siteId, [siteA.id, siteB.id]));
    await db.delete(seoMeta).where(eq(seoMeta.siteId, siteA.id));
    await db.delete(pages).where(eq(pages.id, pageQ.id));
  });
  await test("granskning 4: lat publicering i GET väntar inte på revalidate-webhooken (och pingar en gång)", async () => {
    // En kundsajt på loopback som svarar först efter 3 s (webhooken har 5 s timeout).
    const { createServer } = await import("node:http");
    let hits = 0;
    const server = createServer((req, res) => {
      hits += 1;
      req.resume();
      setTimeout(() => res.end("ok"), 3000);
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as { port: number }).port;
    // Testläge (lib/e2e.ts) släpper igenom webhooken till loopback.
    process.env.SITECMS_E2E = "1";
    await db.update(sites).set({ revalidateUrl: `http://127.0.0.1:${port}/api/revalidate` }).where(eq(sites.id, siteA.id));
    try {
      const live = (await loadLive(pageRef))!;
      const before = await blockValue("hero.title");
      await saveEntity(pageRef, applyPagePatch(live.data, [{ key: "hero.title", value: "Lat utan väntan" }]), { canPublish: true, draftMode: true, actor });
      await scheduleDraft(pageRef, new Date(Date.now() + 5 * 60 * 1000), { actor });
      await db.update(contentDrafts).set({ scheduledAt: new Date(Date.now() - 1000) }).where(eq(contentDrafts.siteId, siteA.id));
      const started = Date.now();
      const responses = await Promise.all([0, 1].map(() => keyContentGET(new Request("http://localhost/api/v1/site/content", { headers: { "x-api-key": key } }))));
      const elapsed = Date.now() - started;
      const bodies = (await Promise.all(responses.map((r) => r.json()))) as { pages: { blocks: { key: string; value: string }[] }[] }[];
      assert.ok(elapsed < 2000, `svaret väntade på webhooken (${elapsed} ms)`);
      assert.ok(bodies.some((b) => b.pages[0].blocks.find((x) => x.key === "hero.title")?.value === "Lat utan väntan"));
      // Webhooken skickas ändå — i bakgrunden, en gång.
      for (let i = 0; i < 100 && hits === 0; i += 1) await new Promise((resolve) => setTimeout(resolve, 50));
      await new Promise((resolve) => setTimeout(resolve, 3500));
      assert.equal(hits, 1, "exakt ett anrop till kundsajten");
      // Tillbaka till föregående live-läge för testerna efter.
      const back = (await loadLive(pageRef))!;
      await saveEntity(pageRef, applyPagePatch(back.data, [{ key: "hero.title", value: before ?? "" }]), { canPublish: true, draftMode: false, actor });
    } finally {
      delete process.env.SITECMS_E2E;
      await db.update(sites).set({ revalidateUrl: null }).where(eq(sites.id, siteA.id));
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  await test("förhandsgranskningen: utkast ovanpå live, osparat ovanpå det", async () => {
    const { createPreviewSession, replacePreviewOverrides } = await import("../lib/preview");
    const live = (await loadLive(pageRef))!;
    await saveEntity(pageRef, applyPagePatch(live.data, [{ key: "hero.title", value: "Utkast i preview" }]), { canPublish: true, draftMode: true, actor });
    const { token } = await createPreviewSession({ siteId: siteA.id, userId: user.id, panelOrigin: "http://localhost:3000" });
    const get = async () => {
      const res = await keyContentGET(
        new Request("http://localhost/api/v1/site/content", { headers: { "x-api-key": key, "x-sitecms-preview": token } }),
      );
      return (await res.json()) as { preview?: boolean; pages: { blocks: { key: string; value: string; alt: string | null }[] }[] };
    };
    let body = await get();
    assert.equal(body.preview, true);
    assert.equal(body.pages[0].blocks.find((b) => b.key === "hero.title")?.value, "Utkast i preview");
    const imageId = (await db.select({ id: blocks.id }).from(blocks).where(and(eq(blocks.pageId, pageA.id), eq(blocks.key, "hero.image"))))[0].id;
    await replacePreviewOverrides({ siteId: siteA.id, userId: user.id, token, updates: [{ blockId: imageId, value: "https://x.se/osparad.jpg" }] });
    body = await get();
    assert.equal(body.pages[0].blocks.find((b) => b.key === "hero.title")?.value, "Utkast i preview");
    assert.equal(body.pages[0].blocks.find((b) => b.key === "hero.image")?.value, "https://x.se/osparad.jpg");
    const plain = await keyContentGET(new Request("http://localhost/api/v1/site/content", { headers: { "x-api-key": key } }));
    const plainBody = (await plain.json()) as { preview?: boolean; pages: { blocks: { key: string; value: string }[] }[] };
    assert.equal(plainBody.preview, undefined);
    assert.equal(plainBody.pages[0].blocks.find((b) => b.key === "hero.title")?.value, "Lat", "utan preview: live");
    await discardDraft(pageRef, actor);
  });
  await test("granskning 6: förhandsgranskningen visar bara utkast för enheter sessionens användare får redigera", async () => {
    const { createPreviewSession } = await import("../lib/preview");
    const [writer] = await db.insert(users).values({ email: EMAIL_WRITER, name: "Skribent" }).returning();
    const [role] = await db.insert(siteRoles).values({ siteId: siteA.id, name: "Skribent", permissions: { "pages.edit": ["home"] } }).returning();
    await db.insert(memberships).values({ userId: writer.id, siteId: siteA.id, role: "editor", customRoleId: role.id });
    const [other] = await db.insert(pages).values({ siteId: siteA.id, slug: "om-oss", title: "Om oss", sortOrder: 98 }).returning();
    await db.insert(blocks).values({ siteId: siteA.id, pageId: other.id, key: "hero.title", type: "text", value: "Om live", sortOrder: 0 });
    await db.insert(seoMeta).values({ siteId: siteA.id, pageSlug: "home", title: "SEO live" });
    const otherRef = { siteId: siteA.id, type: "page" as const, entityId: other.id };
    const seoHome = { siteId: siteA.id, type: "seo" as const, entityId: "home" };
    // Ägaren har utkast på home, om-oss och SEO.
    await saveEntity(pageRef, applyPagePatch((await loadLive(pageRef))!.data as PageData, [{ key: "hero.title", value: "Home-utkast" }]), { canPublish: true, draftMode: true, actor });
    await saveEntity(otherRef, applyPagePatch((await loadLive(otherRef))!.data as PageData, [{ key: "hero.title", value: "Om-utkast" }]), { canPublish: true, draftMode: true, actor });
    await saveEntity(seoHome, { title: "SEO-utkast", description: null, ogImage: null }, { canPublish: true, draftMode: true, actor });
    type Body = { pages: { slug: string; blocks: { key: string; value: string }[] }[]; seo: { pageSlug: string; title: string | null }[] };
    const previewAs = async (userId: string): Promise<Body> => {
      const { token } = await createPreviewSession({ siteId: siteA.id, userId, panelOrigin: "http://localhost:3000" });
      const res = await keyContentGET(new Request("http://localhost/api/v1/site/content", { headers: { "x-api-key": key, "x-sitecms-preview": token } }));
      return (await res.json()) as Body;
    };
    const title = (body: Body, slug: string) => body.pages.find((p) => p.slug === slug)?.blocks.find((b) => b.key === "hero.title")?.value;
    const asWriter = await previewAs(writer.id);
    assert.equal(title(asWriter, "home"), "Home-utkast", "egen sida: utkastet syns");
    assert.equal(title(asWriter, "om-oss"), "Om live", "sida rollen inte får redigera: live");
    assert.equal(asWriter.seo.find((x) => x.pageSlug === "home")?.title, "SEO live", "SEO utan seo.edit: live");
    const asOwner = await previewAs(user.id);
    assert.equal(title(asOwner, "home"), "Home-utkast");
    assert.equal(title(asOwner, "om-oss"), "Om-utkast", "ägaren ser allt som förut");
    assert.equal(asOwner.seo.find((x) => x.pageSlug === "home")?.title, "SEO-utkast");
    // Medlemskapet borttaget → sessionen visar bara live.
    await db.delete(memberships).where(eq(memberships.userId, writer.id));
    assert.equal(title(await previewAs(writer.id), "home"), "Lat");
    await discardDraft(pageRef, actor);
    await discardDraft(otherRef, actor);
    await discardDraft(seoHome, actor);
    await db.delete(pages).where(eq(pages.id, other.id));
    await db.delete(seoMeta).where(eq(seoMeta.siteId, siteA.id));
    await db.delete(siteRoles).where(eq(siteRoles.id, role.id));
  });

  console.log("inlägg");
  const [postA] = await db.insert(posts).values({ siteId: siteA.id, slug: "nyhet", title: "Nyhet", published: false }).returning();
  const postRef = { siteId: siteA.id, type: "post" as const, entityId: postA.id };
  await test("opublicerat inlägg kan schemaläggas utan ändring och publiceras med published_at", async () => {
    const r = await scheduleDraft(postRef, new Date(Date.now() + 5 * 60 * 1000), { actor });
    assert.ok(r.ok, JSON.stringify(r));
    await db.update(contentDrafts).set({ scheduledAt: new Date(Date.now() - 1000) }).where(eq(contentDrafts.entityId, postA.id));
    const res = await keyPostsGET(new Request("http://localhost/api/v1/site/posts", { headers: { "x-api-key": key } }));
    const body = (await res.json()) as { posts: { slug: string; publishedAt: string | null }[] };
    assert.equal(body.posts.length, 1);
    assert.ok(body.posts[0].publishedAt);
  });
  await test("utkast för publicerat inlägg ändrar inte det publicerade förrän Publicera", async () => {
    const live = (await loadLive(postRef))!;
    await saveEntity(postRef, { ...(live.data as PostData), title: "Ny titel" }, { canPublish: true, draftMode: true, actor });
    assert.equal((await db.select().from(posts).where(eq(posts.id, postA.id)))[0].title, "Nyhet");
    assert.ok((await publishDraft(postRef, { actor, skipRevalidate: true })).ok);
    assert.equal((await db.select().from(posts).where(eq(posts.id, postA.id)))[0].title, "Ny titel");
  });

  await test("granskning 13a: opublicerat inlägg utan utkast publiceras två gånger samtidigt → en vinner, en revision", async () => {
    const [fresh] = await db.insert(posts).values({ siteId: siteA.id, slug: "kapplopning", title: "Kapplöpning", published: false }).returning();
    const ref = { siteId: siteA.id, type: "post" as const, entityId: fresh.id };
    await recordRevisionForTest(ref);
    const before = (await listRevisions(ref)).length;
    const x1 = new PgClient({ connectionString: process.env.DATABASE_URL });
    const x2 = new PgClient({ connectionString: process.env.DATABASE_URL });
    await x1.connect();
    await x2.connect();
    const lockWaits = async (n: number) => {
      for (let i = 0; i < 300; i += 1) {
        const waiting = await lockWaiters();
        if (waiting >= n) return;
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      throw new Error(`väntade på ${n} låsväntande frågor`);
    };
    try {
      // A blockeras på inläggets radlås när den ska skriva (har läst att inlägget är opublicerat).
      await x1.query("begin");
      await x1.query("update posts set title = title where id = $1", [fresh.id]);
      const a = publishDraft(ref, { actor, skipRevalidate: true });
      await lockWaits(1);
      // B läser live (opublicerat) och blockeras sedan innan den läser senaste revisionen.
      await x2.query("begin");
      await x2.query("lock table content_drafts in access exclusive mode");
      const b = publishDraft(ref, { actor, skipRevalidate: true });
      await lockWaits(2);
      // A blir klar (publicerat + revision) medan B väntar; sedan släpps B.
      await x1.query("commit");
      const ra = await a;
      await x2.query("commit");
      const rb = await b;
      assert.equal([ra, rb].filter((r) => r.ok).length, 1, JSON.stringify([ra, rb]));
      assert.ok(!rb.ok && rb.code === "no-draft", JSON.stringify(rb));
      assert.equal((await listRevisions(ref)).length, before + 1, "exakt en ny revision");
    } finally {
      await x1.end();
      await x2.end();
    }
  });

  console.log("tjänster och SEO");
  await db.insert(services).values([
    { siteId: siteA.id, title: "Grävning", sortOrder: 0 },
    { siteId: siteA.id, title: "Snö", sortOrder: 1 },
  ]);
  const svcRef = { siteId: siteA.id, type: "services" as const, entityId: siteA.id };
  await test("tjänstelistan: ta bort, lägg till, byt ordning i ett utkast → publicera", async () => {
    const live = (await loadLive(svcRef))!.data as ServicesData;
    const next: ServicesData = {
      items: [
        { id: crypto.randomUUID(), title: "Schakt", description: null, price: "1 kr", visible: true },
        { ...live.items[0], price: "500 kr" },
      ],
    };
    await saveEntity(svcRef, next, { canPublish: true, draftMode: true, actor });
    assert.equal((await db.select().from(services).where(eq(services.siteId, siteA.id))).length, 2);
    assert.ok((await publishDraft(svcRef, { actor, skipRevalidate: true })).ok);
    const rows = await db.select().from(services).where(eq(services.siteId, siteA.id)).orderBy(services.sortOrder);
    assert.deepEqual(rows.map((r) => [r.title, r.price, r.sortOrder]), [["Schakt", "1 kr", 0], ["Grävning", "500 kr", 1]]);
  });
  await test("arkitektbeslut: tjänsternas entity_id = sajtens id, standardspråket lagras som ''", async () => {
    const rows = await db.select().from(contentRevisions).where(and(eq(contentRevisions.siteId, siteA.id), eq(contentRevisions.entityType, "services")));
    assert.ok(rows.length > 0);
    assert.ok(rows.every((r) => r.entityId === siteA.id && r.locale === ""));
    await saveEntity(pageRef, applyPagePatch((await loadLive(pageRef))!.data as PageData, [{ key: "hero.title", value: "Locale-koll" }]), { canPublish: true, draftMode: true, actor });
    const [draftRow] = await db.select().from(contentDrafts).where(and(eq(contentDrafts.siteId, siteA.id), eq(contentDrafts.entityType, "page")));
    assert.equal(draftRow.locale, "");
    await discardDraft(pageRef, actor);
  });
  await test("ett kvarlämnat services-utkast med entity_id \"all\" kraschar inget", async () => {
    const allRef = { siteId: siteA.id, type: "services" as const, entityId: "all" };
    assert.equal(await loadLive(allRef), null);
    await db.insert(contentDrafts).values({ siteId: siteA.id, entityType: "services", entityId: "all", locale: "", data: { items: [] }, scheduledAt: new Date(Date.now() - 60_000) });
    const due = await publishDue({ siteId: siteA.id });
    assert.equal(due.failed, 0);
    assert.equal((await db.select().from(contentDrafts).where(and(eq(contentDrafts.siteId, siteA.id), eq(contentDrafts.entityId, "all")))).length, 0, "det föräldralösa utkastet städas bort");
    assert.equal((await db.select().from(services).where(eq(services.siteId, siteA.id))).length, 2, "live orört");
  });
  await db.insert(seoMeta).values({ siteId: siteA.id, pageSlug: "home", title: "Gammal" });
  const seoRef = { siteId: siteA.id, type: "seo" as const, entityId: "home" };
  await test("SEO i utkast syns i förhandsgranskningens underlag men inte live", async () => {
    await saveEntity(seoRef, { title: "Ny SEO", description: null, ogImage: null }, { canPublish: true, draftMode: true, actor });
    assert.equal((await db.select().from(seoMeta).where(eq(seoMeta.siteId, siteA.id)))[0].title, "Gammal");
    const { previewDrafts } = await import("../lib/content/store");
    assert.equal((await previewDrafts(siteA.id)).seo.get("home")?.title, "Ny SEO");
    await discardDraft(seoRef, actor);
  });
  await test("granskning 1: sparning utan publiceringsrätt nollar schemaläggningen (tjänster, SEO); med rätt behålls den", async () => {
    for (const [ref, data] of [
      [svcRef, { items: [{ id: crypto.randomUUID(), title: "Schemalagd", description: null, price: null, visible: true }] }],
      [seoRef, { title: "Schemalagd SEO", description: null, ogImage: null }],
    ] as const) {
      await saveEntity(ref, data as never, { canPublish: true, draftMode: true, actor });
      assert.ok((await scheduleDraft(ref, new Date(Date.now() + 60 * 60 * 1000), { actor })).ok);
      const kept = await saveEntity(ref, data as never, { canPublish: true, draftMode: true, actor });
      assert.ok(kept.ok && kept.mode === "draft" && kept.draft?.scheduledAt && !kept.scheduleCleared, `${ref.type}: med rätt behålls`);
      const cleared = await saveEntity(ref, data as never, { canPublish: false, draftMode: true, actor });
      assert.ok(cleared.ok && cleared.mode === "draft" && cleared.draft?.scheduledAt === null && cleared.scheduleCleared === true, `${ref.type}: ${JSON.stringify(cleared)}`);
      const draft = await getDraft(ref);
      assert.equal(draft?.scheduledAt, null);
      assert.equal(draft?.scheduledBy, null);
      await discardDraft(ref, actor);
    }
  });

  await test("granskning 13b: sparning utan publiceringsrätt skrivs aldrig live, även om utkastläget hunnit slås av", async () => {
    const live = (await loadLive(pageRef))!;
    const before = await blockValue("hero.title");
    const result = await saveEntity(pageRef, applyPagePatch(live.data, [{ key: "hero.title", value: "Ogranskad" }]), {
      canPublish: false,
      draftMode: false,
      actor,
    });
    assert.ok(result.ok && result.mode === "draft", JSON.stringify(result));
    assert.equal(await blockValue("hero.title"), before, "live orört");
    assert.equal(((await getDraft(pageRef))?.data as PageData | null)?.blocks["hero.title"].value, "Ogranskad");
    // Med publiceringsrätt och utan utkastläge: direkt som förut.
    await discardDraft(pageRef, actor);
    const direct = await saveEntity(pageRef, applyPagePatch(live.data, [{ key: "hero.title", value: before ?? "" }]), { canPublish: true, draftMode: false, actor });
    assert.ok(direct.ok && direct.mode === "direct");
  });

  console.log("historik");
  await test("Återställ i direktläge skriver live + revision restore", async () => {
    const revs = await listRevisions(pageRef);
    const importRev = revs[revs.length - 1];
    const result = await restoreRevision(siteA.id, importRev.id, { actor, draftMode: false });
    assert.ok(result.ok && result.mode === "direct");
    assert.equal(await blockValue("hero.title"), "Välkommen");
    assert.equal((await listRevisions(pageRef))[0].kind, "restore");
  });
  await test("Återställ i utkastläge skapar ett utkast", async () => {
    const revs = await listRevisions(pageRef);
    const result = await restoreRevision(siteA.id, revs[1].id, { actor, draftMode: true });
    assert.ok(result.ok && result.mode === "draft");
    assert.equal(await blockValue("hero.title"), "Välkommen");
    assert.ok(await getDraft(pageRef));
    await discardDraft(pageRef, actor);
  });

  console.log("tenant-isolering");
  await test("sajt B kommer inte åt sajt A:s enheter eller revisioner", async () => {
    assert.equal(await loadLive({ siteId: siteB.id, type: "page", entityId: pageA.id }), null);
    assert.equal(await loadLive({ siteId: siteB.id, type: "post", entityId: postA.id }), null);
    const save = await saveEntity({ siteId: siteB.id, type: "page", entityId: pageA.id }, { blocks: {} }, { canPublish: true, draftMode: true, actor });
    assert.ok(!save.ok && save.code === "not-found");
    const rev = (await listRevisions(pageRef))[0];
    const restore = await restoreRevision(siteB.id, rev.id, { actor, draftMode: false });
    assert.ok(!restore.ok && restore.code === "not-found");
    const publish = await publishDraft({ siteId: siteB.id, type: "page", entityId: pageA.id }, { actor });
    assert.ok(!publish.ok);
  });

  console.log("översättningar (locale ≠ '')");
  await db.update(sites).set({ locales: ["sv", "en"], defaultLocale: "sv" }).where(eq(sites.id, siteA.id));
  const { saveTranslation } = await import("../lib/i18n/save");
  const { deleteTranslationsForLocale, getTranslation } = await import("../lib/i18n/store");
  const { previewTranslationDrafts } = await import("../lib/content/store");
  const enRef = { siteId: siteA.id, type: "page" as const, entityId: pageA.id, locale: "en" };
  const tUser = { id: user.id, email: user.email };
  const formOf = (values: Record<string, string>) => (name: string) => values[name] ?? null;
  const blocksBefore = async () => (await db.select({ key: blocks.key, value: blocks.value, alt: blocks.alt }).from(blocks).where(eq(blocks.pageId, pageA.id))).sort((a, b) => a.key.localeCompare(b.key));
  const liveBlocks = await blocksBefore();

  await setSiteDraftMode(siteA.id, false);
  await test("direktläge: översättningen publiceras + revision direct på språket, live-tabellerna orörda", async () => {
    const r = await saveTranslation({ canPublish: true, siteId: siteA.id, entityType: "page", entityId: pageA.id, locale: "EN", user: tUser, read: formOf({ "block:hero.title": "Welcome", "block:hero.image": "Excavator" }) });
    assert.ok(r.ok && r.mode === "direct", JSON.stringify(r));
    assert.deepEqual((await getTranslation(siteA.id, "page", pageA.id, "en"))?.blocks, { "hero.title": { value: "Welcome" }, "hero.image": { alt: "Excavator" } });
    const revs = await listRevisions(enRef);
    assert.deepEqual(revs.map((x) => x.kind), ["direct", "import"]);
    assert.ok((await db.select().from(contentRevisions).where(eq(contentRevisions.locale, "en"))).length >= 2);
    assert.deepEqual(await blocksBefore(), liveBlocks);
  });
  await test("standardspråket och okända språk avvisas av saveTranslation", async () => {
    for (const locale of ["sv", "", "de", "x!"]) {
      const r = await saveTranslation({ canPublish: true, siteId: siteA.id, entityType: "page", entityId: pageA.id, locale, user: tUser, read: formOf({}) });
      assert.ok(!r.ok && r.error === "locale", locale);
    }
    const other = await saveTranslation({ canPublish: true, siteId: siteB.id, entityType: "page", entityId: pageA.id, locale: "en", user: tUser, read: formOf({}) });
    assert.ok(!other.ok, "en annan sajts sida");
  });

  await setSiteDraftMode(siteA.id, true);
  await test("utkastläge: översättningen sparas som utkast med språkkoden; publicerat orört", async () => {
    const { state } = await getEditorState(enRef);
    const r = await saveTranslation({ canPublish: true, 
      siteId: siteA.id,
      entityType: "page",
      entityId: pageA.id,
      locale: "en",
      user: tUser,
      baseRevisionId: state.baseRevisionId,
      read: formOf({ "block:hero.title": "Welcome (draft)", "block:hero.image": "Excavator" }),
    });
    assert.ok(r.ok && r.mode === "draft" && r.draft);
    const [row] = await db.select().from(contentDrafts).where(and(eq(contentDrafts.siteId, siteA.id), eq(contentDrafts.locale, "en")));
    assert.equal(row.entityType, "page");
    assert.equal((await getTranslation(siteA.id, "page", pageA.id, "en"))?.blocks["hero.title"].value, "Welcome");
    assert.equal(await getDraft(pageRef), null, "standardspråkets utkast påverkas inte");
    const preview = await previewTranslationDrafts(siteA.id, "en");
    assert.equal(preview.page.get(pageA.id)?.blocks["hero.title"].value, "Welcome (draft)");
  });
  await test("utkastläge: Publicera skriver content_translations atomiskt + revision publish, aldrig live", async () => {
    const p = await publishDraft(enRef, { actor, skipRevalidate: true });
    assert.ok(p.ok, JSON.stringify(p));
    assert.equal((await getTranslation(siteA.id, "page", pageA.id, "en"))?.blocks["hero.title"].value, "Welcome (draft)");
    assert.equal(await getDraft(enRef), null);
    assert.equal((await listRevisions(enRef))[0].kind, "publish");
    assert.deepEqual(await blocksBefore(), liveBlocks);
  });
  await test("utkastläge: konflikt per språk (någon publicerade på samma språk emellan)", async () => {
    const { state } = await getEditorState(enRef);
    await saveTranslation({ canPublish: true, siteId: siteA.id, entityType: "page", entityId: pageA.id, locale: "en", user: tUser, baseRevisionId: state.baseRevisionId, read: formOf({ "block:hero.title": "Mine" }) });
    await saveEntity(enRef, { blocks: { "hero.title": { value: "Theirs" } } } as never, { canPublish: true, draftMode: false, actor });
    const p = await publishDraft(enRef, { actor, skipRevalidate: true });
    assert.ok(!p.ok && p.code === "conflict" && p.changes?.some((c) => c.field === "hero.title"));
    // En publicering på standardspråket är ingen konflikt för engelskan och tvärtom.
    assert.ok((await publishDraft(enRef, { actor, force: true, skipRevalidate: true })).ok);
    assert.equal((await getTranslation(siteA.id, "page", pageA.id, "en"))?.blocks["hero.title"].value, "Mine");
  });
  await test("schemalagd publicering och återställning per språk", async () => {
    await saveTranslation({ canPublish: true, siteId: siteA.id, entityType: "page", entityId: pageA.id, locale: "en", user: tUser, read: formOf({ "block:hero.title": "Scheduled" }) });
    const at = new Date(Date.now() + 5 * 60_000);
    assert.ok((await scheduleDraft(enRef, at, { actor })).ok);
    const due = await publishDue({ siteId: siteA.id, now: new Date(at.getTime() + 1000) });
    assert.equal(due.published, 1);
    assert.equal((await getTranslation(siteA.id, "page", pageA.id, "en"))?.blocks["hero.title"].value, "Scheduled");
    assert.equal((await listRevisions(enRef))[0].kind, "scheduled");
    const welcome = (await listRevisions(enRef)).filter((r) => r.kind === "direct").at(-1)!;
    const restored = await restoreRevision(siteA.id, welcome.id, { actor, draftMode: true });
    assert.ok(restored.ok && restored.mode === "draft");
    assert.equal(((await getDraft(enRef))!.data as unknown as { blocks: Record<string, { value?: string }> }).blocks["hero.title"].value, "Welcome");
    await discardDraft(enRef, actor);
    assert.deepEqual(await blocksBefore(), liveBlocks, "inget av detta rör live-tabellerna");
  });
  await test("borttaget språk tar bort dess utkast och översättningar", async () => {
    await saveTranslation({ canPublish: true, siteId: siteA.id, entityType: "page", entityId: pageA.id, locale: "en", user: tUser, read: formOf({ "block:hero.title": "Gone" }) });
    assert.ok(await getDraft(enRef));
    await deleteTranslationsForLocale(siteA.id, "en");
    assert.equal(await getDraft(enRef), null);
    assert.equal(await getTranslation(siteA.id, "page", pageA.id, "en"), null);
  });
  await setSiteDraftMode(siteA.id, false);

  console.log("poster i samlingar (entity_type entry)");
  const fields: CollectionField[] = [
    { key: "namn", type: "text", label: "Namn", help: null, required: true },
    { key: "roll", type: "text", label: "Roll", help: null, required: false },
    { key: "bild", type: "image", label: "Bild", help: null, required: false },
  ];
  await db.insert(collections).values({ siteId: siteA.id, key: "team", label: "Team", singular: "Medarbetare", titleField: "namn", hasSlug: true, sortable: true, fields });
  const team = (await getCollectionByKey(siteA.id, "team"))!;
  const storeActor = { userId: user.id, userEmail: user.email };
  const setDraftMode = (on: boolean) => db.update(sites).set({ draftMode: on }).where(eq(sites.id, siteA.id));
  const entryRow = async (id: string) => (await db.select().from(entries).where(eq(entries.id, id)))[0];

  await setDraftMode(false);
  let anna = "";
  await test("direktläge: ny post skapas opublicerad med revision direct", async () => {
    const r = await saveEntry({ canPublish: true, siteId: siteA.id, collection: team, entryId: null, values: { namn: "Anna", roll: "Snickare" }, actor: storeActor });
    assert.ok(r.ok && r.created && r.mode === "direct");
    anna = r.entry.id;
    assert.equal(r.entry.published, false);
    assert.equal(r.entry.slug, "anna");
    const revs = await listRevisions({ siteId: siteA.id, type: "entry", entityId: anna });
    assert.deepEqual(revs.map((x) => x.kind), ["direct"]);
  });
  const annaRef = () => ({ siteId: siteA.id, type: "entry" as const, entityId: anna });
  await test("direktläge: Spara skriver live + revision direct och kan ångras via revisionen", async () => {
    const r = await saveEntry({ canPublish: true, siteId: siteA.id, collection: team, entryId: anna, values: { namn: "Anna", roll: "Platschef" }, actor: storeActor });
    assert.ok(r.ok && r.mode === "direct" && r.undoId);
    assert.equal((await entryRow(anna)).data.roll, "Platschef");
    const [log] = await db.select().from(auditLogs).where(eq(auditLogs.id, r.undoId!));
    const undo = log.undoData as { kind: string; revisionId: string };
    assert.equal(undo.kind, "revision");
    const restored = await restoreRevision(siteA.id, undo.revisionId, { actor, draftMode: false });
    assert.ok(restored.ok && restored.mode === "direct");
    assert.equal((await entryRow(anna)).data.roll, "Snickare");
    assert.equal((await listRevisions(annaRef()))[0].kind, "restore");
  });
  await test("direktläge: Publicera sätter published utan att röra innehållet", async () => {
    const r = await publishEntry({ siteId: siteA.id, collection: team, entryId: anna, actor: storeActor });
    assert.ok(r.ok && r.entry.published && r.entry.publishedAt);
  });

  await setDraftMode(true);
  await test("utkastläge: Spara skriver bara utkastet (slug + data), live orört", async () => {
    const { state } = await getEditorState(annaRef());
    const r = await saveEntry({ canPublish: true, 
      siteId: siteA.id,
      collection: team,
      entryId: anna,
      slug: "anna-a",
      values: { namn: "Anna A", roll: "Platschef" },
      baseRevisionId: state.baseRevisionId,
      actor: storeActor,
    });
    assert.ok(r.ok && r.mode === "draft" && r.draft && r.slug === "anna-a");
    const row = await entryRow(anna);
    assert.equal(row.data.namn, "Anna");
    assert.equal(row.slug, "anna");
    const draft = await getDraft(annaRef());
    assert.deepEqual((draft!.data as EntryDocumentData).slug, "anna-a");
    assert.equal((draft!.data as EntryDocumentData).data.namn, "Anna A");
  });
  await test("utkastläge: Publicera applicerar utkastet atomiskt + revision publish", async () => {
    const p = await publishDraft(annaRef(), { actor, skipRevalidate: true });
    assert.ok(p.ok, JSON.stringify(p));
    const row = await entryRow(anna);
    assert.equal(row.data.namn, "Anna A");
    assert.equal(row.slug, "anna-a");
    assert.equal(row.published, true);
    assert.equal(await getDraft(annaRef()), null);
    assert.equal((await listRevisions(annaRef()))[0].kind, "publish");
  });
  let bo = "";
  await test("utkastläge: ny post skapas opublicerad direkt och kan publiceras utan utkast", async () => {
    const r = await saveEntry({ canPublish: true, siteId: siteA.id, collection: team, entryId: null, values: { namn: "Bo" }, actor: storeActor });
    assert.ok(r.ok && r.created && r.mode === "draft");
    bo = r.entry.id;
    assert.equal(r.entry.published, false);
    assert.equal(await getDraft({ siteId: siteA.id, type: "entry", entityId: bo }), null);
    const p = await publishDraft({ siteId: siteA.id, type: "entry", entityId: bo }, { actor, skipRevalidate: true });
    assert.ok(p.ok);
    assert.equal((await entryRow(bo)).published, true);
  });
  await test("utkastläge: obligatoriskt fält tomt i utkastet → kan inte publiceras", async () => {
    const boRef = { siteId: siteA.id, type: "entry" as const, entityId: bo };
    await saveEntity(boRef, { slug: "bo", data: { namn: "" } }, { canPublish: true, draftMode: true, actor });
    const p = await publishDraft(boRef, { actor, skipRevalidate: true });
    assert.ok(!p.ok && p.code === "invalid" && p.fieldErrors?.namn);
    assert.equal((await entryRow(bo)).data.namn, "Bo");
    await discardDraft(boRef, actor);
  });
  await test("utkastläge: konflikt när någon annan publicerat emellan, Publicera ändå fungerar", async () => {
    const { state } = await getEditorState(annaRef());
    await saveEntry({ canPublish: true, siteId: siteA.id, collection: team, entryId: anna, values: { namn: "Anna B" }, baseRevisionId: state.baseRevisionId, actor: storeActor });
    // Någon annan publicerar direkt (t.ex. en återställning) → ny revision.
    await saveEntity(annaRef(), { slug: "anna-a", data: { namn: "Anna C", roll: "Platschef" } }, { canPublish: true, draftMode: false, actor });
    const p = await publishDraft(annaRef(), { actor, skipRevalidate: true });
    assert.ok(!p.ok && p.code === "conflict");
    const forced = await publishDraft(annaRef(), { actor, force: true, skipRevalidate: true });
    assert.ok(forced.ok);
    assert.equal((await entryRow(anna)).data.namn, "Anna B");
  });
  await test("utkastläge: slug som hunnit tas av en annan post får suffix vid publicering", async () => {
    await saveEntry({ canPublish: true, siteId: siteA.id, collection: team, entryId: bo, slug: "delad", values: { namn: "Bo" }, actor: storeActor });
    await db.update(entries).set({ slug: "delad" }).where(eq(entries.id, anna));
    const p = await publishDraft({ siteId: siteA.id, type: "entry", entityId: bo }, { actor, skipRevalidate: true });
    assert.ok(p.ok);
    assert.equal((await entryRow(bo)).slug, "delad-2");
  });
  await test("utkastläge: schemalagd publicering av en post via publishDue", async () => {
    await saveEntry({ canPublish: true, siteId: siteA.id, collection: team, entryId: anna, values: { namn: "Anna Schemalagd" }, actor: storeActor });
    const at = new Date(Date.now() + 5 * 60_000);
    assert.ok((await scheduleDraft(annaRef(), at, { actor })).ok);
    const due = await publishDue({ siteId: siteA.id, now: new Date(at.getTime() + 1000) });
    assert.equal(due.published, 1);
    assert.equal((await entryRow(anna)).data.namn, "Anna Schemalagd");
    assert.equal((await listRevisions(annaRef()))[0].kind, "scheduled");
  });
  await test("granskning 7: samlings-API:t publicerar förfallna utkast lat (lista och enskild post)", async () => {
    await saveEntry({ canPublish: true, siteId: siteA.id, collection: team, entryId: anna, values: { namn: "Anna lat" }, actor: storeActor });
    assert.ok((await scheduleDraft(annaRef(), new Date(Date.now() + 5 * 60_000), { actor })).ok);
    await db.update(contentDrafts).set({ scheduledAt: new Date(Date.now() - 1000) }).where(eq(contentDrafts.entityId, anna));
    const res = await keyEntriesGET(new Request("http://localhost/api/v1/site/collections/team", { headers: { "x-api-key": key } }), {
      params: Promise.resolve({ key: "team" }),
    });
    const body = (await res.json()) as { entries: { id: string; title: string }[] };
    assert.equal(body.entries.find((e) => e.id === anna)?.title, "Anna lat", JSON.stringify(body));
    assert.equal(await getDraft(annaRef()), null);
    // Enskild post: samma sak.
    await saveEntry({ canPublish: true, siteId: siteA.id, collection: team, entryId: anna, values: { namn: "Anna lat 2" }, actor: storeActor });
    assert.ok((await scheduleDraft(annaRef(), new Date(Date.now() + 5 * 60_000), { actor })).ok);
    await db.update(contentDrafts).set({ scheduledAt: new Date(Date.now() - 1000) }).where(eq(contentDrafts.entityId, anna));
    const one = await keyEntryGET(new Request(`http://localhost/api/v1/site/collections/team/${anna}`, { headers: { "x-api-key": key } }), {
      params: Promise.resolve({ key: "team", slugOrId: anna }),
    });
    const oneBody = (await one.json()) as { entry?: { title: string } };
    assert.equal(oneBody.entry?.title, "Anna lat 2", JSON.stringify(oneBody));
  });
  await test("Avpublicera i utkastläge är direkt och lämnar utkastet", async () => {
    await saveEntry({ canPublish: true, siteId: siteA.id, collection: team, entryId: anna, values: { namn: "Anna D" }, actor: storeActor });
    const r = await unpublishEntry({ siteId: siteA.id, collection: team, entryId: anna, actor: storeActor });
    assert.ok(r.ok && !r.entry.published);
    assert.ok(await getDraft(annaRef()));
  });
  await test("tenant-isolering: sajt B ser inte sajt A:s post", async () => {
    assert.equal(await loadLive({ siteId: siteB.id, type: "entry", entityId: anna }), null);
    const p = await publishDraft({ siteId: siteB.id, type: "entry", entityId: anna }, { actor });
    assert.ok(!p.ok);
  });
  await test("radering städar utkast (alla språk), översättningar och begäran om publicering", async () => {
    await db.insert(contentDrafts).values({ siteId: siteA.id, entityType: "entry", entityId: anna, locale: "en", data: { data: { namn: "Anna EN" } } });
    await db.insert(contentTranslations).values({ siteId: siteA.id, entityType: "entry", entityId: anna, locale: "en", data: { data: { namn: "Anna EN" } } });
    await db.insert(publishRequests).values({ siteId: siteA.id, entityType: "entry", entityId: anna, locale: "", requestedByEmail: user.email });
    const r = await deleteEntry({ siteId: siteA.id, collection: team, entryId: anna, actor: storeActor });
    assert.ok(r.ok);
    assert.equal((await db.select().from(contentDrafts).where(eq(contentDrafts.entityId, anna))).length, 0);
    assert.equal((await db.select().from(contentTranslations).where(eq(contentTranslations.entityId, anna))).length, 0);
    assert.equal((await db.select().from(publishRequests).where(eq(publishRequests.entityId, anna))).length, 0);
    assert.ok((await db.select().from(contentRevisions).where(eq(contentRevisions.entityId, anna))).length > 0, "historiken ligger kvar");
  });
  await setDraftMode(false);

  console.log("rensning");
  await test("pruneRevisions behåller 50 senaste + allt yngre än 90 dagar", async () => {
    const old = new Date(Date.now() - 200 * 24 * 60 * 60 * 1000);
    const extra = Array.from({ length: 60 }, (_, i) => ({
      siteId: siteA.id,
      entityType: "seo" as const,
      entityId: "gammal",
      data: { title: `v${i}`, description: null, ogImage: null },
      kind: "direct" as const,
      parentRevisionId: crypto.randomUUID(),
      createdAt: new Date(old.getTime() + i * 1000),
    }));
    await db.insert(contentRevisions).values(extra);
    const pruned = await pruneRevisions({ siteId: siteA.id });
    assert.equal(pruned, 10);
    const left = await db.select().from(contentRevisions).where(and(eq(contentRevisions.siteId, siteA.id), eq(contentRevisions.entityId, "gammal")));
    assert.equal(left.length, 50);
  });

  console.log("schema");
  await test("granskning 5: varje index som migreringarna skapar finns deklarerat i lib/db/schema.ts (db:push tar inte bort det)", async () => {
    const schema = await import("../lib/db/schema");
    const declared = new Set<string>();
    const tables = new Set<string>();
    for (const value of Object.values(schema)) {
      if (!is(value, PgTable)) continue;
      const config = getTableConfig(value);
      tables.add(config.name);
      for (const index of config.indexes) if (index.config.name) declared.add(`${config.name}.${index.config.name}`);
    }
    // Index som inte bär upp en constraint (primärnycklar/unika constraints hanteras av drizzle som constraints).
    const result = await db.execute<{ tablename: string; indexname: string }>(
      sql`select tablename, indexname from pg_indexes where schemaname = 'public' and indexname not in (select conname from pg_constraint) order by 1, 2`,
    );
    const rows = (Array.isArray(result) ? result : (result as unknown as { rows: { tablename: string; indexname: string }[] }).rows);
    const missing = rows.filter((r) => tables.has(r.tablename) && !declared.has(`${r.tablename}.${r.indexname}`)).map((r) => `${r.tablename}.${r.indexname}`);
    assert.deepEqual(missing, [], `index som bara finns i SQL: ${missing.join(", ")}`);
  });

  await cleanup();
  console.log(`\n${passed} tester gick igenom.`);
  process.exit(0);
}

main().catch(async (err) => {
  console.error(err);
  try {
    await cleanup();
  } catch {
    // ignorera
  }
  process.exit(1);
});
