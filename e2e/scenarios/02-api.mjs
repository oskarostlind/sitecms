export const name = "api";
export const description = "Content-API: form, nyckelisolering och 401";

const keys = (obj) => Object.keys(obj).sort();

export async function run(t) {
  const { main, annan } = t.fixtures;

  await t.step("GET /content har samma form som idag (docs/RELEASE-1.0.md järnregel 1)", async () => {
    const res = await t.api("/content", { key: main.apiKey });
    t.equal(res.status, 200, "status");
    t.equal(res.headers.get("content-type")?.split(";")[0], "application/json", "content-type");
    t.assert(res.headers.get("cache-control"), "Cache-Control satt");
    t.equal(keys(res.data).join(","), "pages,seo,services,site", "toppnivånycklar");
    t.equal(keys(res.data.site).join(","), "domain,name", "site-nycklar");
    const home = res.data.pages.find((p) => p.slug === "home");
    t.assert(home, "sidan home finns");
    t.equal(keys(home).join(","), "blocks,description,slug,title", "sidnycklar");
    t.equal(keys(home.blocks[0]).join(","), "alt,help,html,key,label,type,value", "blocknycklar");
    t.equal(keys(res.data.services[0]).join(","), "description,price,title", "tjänstenycklar");
    t.equal(keys(res.data.seo[0]).join(","), "description,ogImage,pageSlug,title", "seo-nycklar");
    const richtext = home.blocks.find((b) => b.key === "intro.body");
    t.includes(richtext.html, "<strong>testföretaget</strong>", "richtext levereras som html");
    const image = home.blocks.find((b) => b.key === "hero.image");
    t.equal(image.alt, "Startbild", "bildblock har alt");
  });

  await t.step("dolda tjänster och oublicerade inlägg läcker inte", async () => {
    const content = await t.api("/content", { key: main.apiKey });
    t.equal(content.data.services.length, 2, "två synliga tjänster");
    t.excludes(JSON.stringify(content.data), "Dold tjänst", "dold tjänst ska inte finnas i svaret");
    const posts = await t.api("/posts", { key: main.apiKey });
    t.equal(posts.status, 200, "status /posts");
    t.equal(posts.data.posts.length, 1, "ett publicerat inlägg");
    t.excludes(JSON.stringify(posts.data), "Hemligt utkast", "utkast ska inte finnas i svaret");
    const draft = await t.api("/posts/utkast", { key: main.apiKey });
    t.equal(draft.status, 404, "oublicerat inlägg ger 404");
    const one = await t.api("/posts/valkommen", { key: main.apiKey });
    t.equal(one.status, 200, "publicerat inlägg ger 200");
    t.equal(one.data.post.title, "Välkommen till bloggen", "titel");
    t.includes(one.data.post.bodyHtml, "<strong>första</strong>", "bodyHtml renderad från markdown");
  });

  await t.step("GET /health", async () => {
    const res = await t.api("/health", { key: main.apiKey });
    t.equal(res.status, 200, "status");
    t.equal(res.data.ok, true, "ok");
    t.equal(res.data.site.slug, "e2e-main", "sajtens slug");
    t.equal(res.data.pages, 2, "antal sidor");
    t.equal(res.data.webhook.configured, true, "webhook konfigurerad");
  });

  await t.step("fel eller saknad nyckel ger 401", async () => {
    t.equal((await t.api("/content", { key: "scms_finns_inte" })).status, 401, "okänd nyckel");
    t.equal((await t.api("/content", {})).status, 401, "ingen nyckel");
  });

  await t.step("nyckeln är bunden till sin sajt (slug-routes och key-routes)", async () => {
    const own = await t.api("/content", { key: annan.apiKey });
    t.includes(JSON.stringify(own.data), "HEMLIGT-INNEHALL-ANNAN-SAJT", "annans nyckel ger annans innehåll");
    t.excludes(JSON.stringify(own.data), "Välkommen till E2E-sajten", "…och inget från huvudsajten");

    const cross = await fetch(`${t.panelUrl}/api/v1/sites/e2e-annan/content`, { headers: { "x-api-key": main.apiKey } });
    t.assert([401, 403, 404].includes(cross.status), `huvudsajtens nyckel mot annans slug ska nekas (fick ${cross.status})`);
    t.excludes(await cross.text(), "HEMLIGT-INNEHALL-ANNAN-SAJT", "ingen läcka i felsvaret");

    const legacy = await fetch(`${t.panelUrl}/api/v1/sites/e2e-main/content`, { headers: { "x-api-key": main.apiKey } });
    t.equal(legacy.status, 200, "slug-route med rätt nyckel (sitecms-next ≤ 0.2)");
  });

  await t.step("en nyckel kan inte skriva schema för en annan sajt", async () => {
    const before = await t.sql("select count(*)::int as n from pages where site_id = $1", [annan.id]);
    const res = await fetch(`${t.panelUrl}/api/v1/sites/e2e-annan/schema`, {
      method: "POST",
      headers: { "x-api-key": main.apiKey, "content-type": "application/json" },
      body: JSON.stringify({ version: 1, pages: [{ slug: "intrang", title: "Intrång", blocks: [{ key: "x.y" }] }] }),
    });
    t.assert([401, 403, 404].includes(res.status), `fick ${res.status}`);
    const after = await t.sql("select count(*)::int as n from pages where site_id = $1", [annan.id]);
    t.equal(after[0].n, before[0].n, "annans sidor är orörda");
  });
}
