/**
 * Seed för webbläsarkörningen av egna roller (scripts/e2e-permissions-browser.cjs):
 * en sajt i utkastläge med sidorna home + om-oss, ett inlägg, en tjänst och
 * en förfrågan; ägare + "Skribent" (posts.edit + pages.edit:[home]).
 *
 *   DATABASE_DRIVER=pg DATABASE_URL=… npx tsx scripts/e2e-permissions-fixtures.ts | grep '^{' > /tmp/perm-fixtures.json
 *
 * Idempotent: tar bort tidigare körningens sajt och konton först.
 */
import { config } from "dotenv";
config({ path: ".env.local" });
import bcrypt from "bcryptjs";
import { inArray, like } from "drizzle-orm";
import { db } from "../lib/db";
import { blocks, memberships, pages, posts, quoteRequests, services, siteRoles, sites, users } from "../lib/db/schema";

const PASSWORD = "Behorighet-2026!";
const SLUG = "e2e-behorighet";

async function main() {
  const old = await db.select({ id: sites.id }).from(sites).where(like(sites.slug, `${SLUG}%`));
  if (old.length) {
    await db.delete(memberships).where(inArray(memberships.siteId, old.map((s) => s.id)));
    await db.delete(sites).where(inArray(sites.id, old.map((s) => s.id)));
  }
  await db.delete(users).where(like(users.email, "%@e2e-behorighet.local"));

  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  const [owner] = await db
    .insert(users)
    .values({ email: "agare@e2e-behorighet.local", name: "Olle Ägare", passwordHash, emailVerifiedAt: new Date() })
    .returning();
  const [writer] = await db
    .insert(users)
    .values({ email: "skribent@e2e-behorighet.local", name: "Sara Skribent", passwordHash, emailVerifiedAt: new Date() })
    .returning();
  const [site] = await db.insert(sites).values({ name: "Behörighetssajten", slug: SLUG, draftMode: true, createdByUserId: owner.id }).returning();
  const [role] = await db
    .insert(siteRoles)
    .values({ siteId: site.id, name: "Skribent", description: "Skriver inlägg och startsidan.", permissions: { "posts.edit": true, "pages.edit": ["home"] } })
    .returning();
  await db.insert(memberships).values([
    { userId: owner.id, siteId: site.id, role: "owner" },
    { userId: writer.id, siteId: site.id, role: "editor", customRoleId: role.id },
  ]);
  const [home] = await db.insert(pages).values({ siteId: site.id, slug: "home", title: "Startsida", sortOrder: 0 }).returning();
  const [about] = await db.insert(pages).values({ siteId: site.id, slug: "om-oss", title: "Om oss", sortOrder: 1 }).returning();
  const [homeBlock] = await db
    .insert(blocks)
    .values({ siteId: site.id, pageId: home.id, key: "hero.title", type: "text", value: "Välkommen", label: "Rubrik" })
    .returning();
  await db.insert(blocks).values({ siteId: site.id, pageId: about.id, key: "hero.title", type: "text", value: "Om oss", label: "Rubrik" });
  await db.insert(posts).values({ siteId: site.id, slug: "nyhet", title: "En nyhet", published: true, publishedAt: new Date() });
  await db.insert(services).values({ siteId: site.id, title: "Takbyte", sortOrder: 0 });
  await db.insert(quoteRequests).values({
    siteId: site.id, name: "Kalle Kund", phone: "070-000", email: "kalle@example.invalid", jobType: "Tak", description: "Hemligt",
  });
  console.log(
    JSON.stringify({ password: PASSWORD, ownerEmail: owner.email, writerEmail: writer.email, siteId: site.id, homeId: home.id, aboutId: about.id, homeBlockId: homeBlock.id }),
  );
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
