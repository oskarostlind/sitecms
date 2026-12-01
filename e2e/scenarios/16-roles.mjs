import { apiAt, apiBlock, captureServerAction, dismissToasts, replayServerAction, setDraftModeViaUi, waitToast } from "../lib/ui.mjs";

export const name = "roles";
export const description = "Egna roller: begränsad roll (inlägg + en sida, utan publicera) → meny, direkt-URL, server action, Begär publicering, tenant";

/** Länktexterna i sajtmenyn. */
async function navLabels(page) {
  const nav = page.getByRole("navigation", { name: "Sajtmeny" }).first();
  return (await nav.getByRole("link").allInnerTexts()).map((s) => s.trim()).filter(Boolean);
}

export async function run(t) {
  const { accounts, main, annan } = t.fixtures;
  const stamp = Date.now().toString(36);
  const roleName = `Skribent ${stamp}`;
  const memberEmail = `skribent.${stamp}@e2e.test`;
  const memberPassword = `losenord-${stamp}-xyz`;
  const memberName = `Skribent Person ${stamp}`;
  const base = `${t.panelUrl}/admin/sites/${main.id}`;
  const subtitleId = main.home.blocks["hero.subtitle"];
  const omTitleId = main.about.blocks["om.title"];
  const state = { since: new Date().toISOString() };

  try {
    await t.step("ägaren skapar rollen: Inlägg + bara Startsida, utan Publicera", async () => {
      state.owner = await t.loggedInContext(accounts.owner);
      state.op = await t.page(state.owner);
      state.op.on("dialog", (d) => d.accept());
      const page = state.op;
      t.equal(await setDraftModeViaUi(t, page, main.id, true), "on", "utkastläge på (krävs för roller utan Publicera)");
      await page.goto(`${base}/roller`, { waitUntil: "networkidle" });
      await page.getByRole("link", { name: /Ny roll/ }).first().click();
      await page.waitForURL((u) => u.pathname.endsWith("/roller/ny"), { timeout: 20000 });
      await page.locator("#role-name").fill(roleName);
      await page.locator("#role-description").fill("Skriver inlägg och startsidan");
      await page.locator("#perm-posts-edit").check();
      await page.locator("#perm-pages-edit").check();
      await page.locator('input[name="scope.pages.edit"][value="list"]').check();
      await page.locator("#pages-edit-target-home").check();
      t.equal(await page.locator("#perm-content-publish").isChecked(), false, "Publicera är inte ikryssad");
      await page.getByRole("button", { name: "Skapa rollen" }).click();
      await page.waitForURL((u) => u.searchParams.get("saved") === "created", { timeout: 20000 });
      const [role] = await t.sql("select id, permissions from site_roles where site_id = $1 and name = $2", [main.id, roleName]);
      t.assert(role, "rollen finns");
      t.equal(JSON.stringify(Object.keys(role.permissions).sort()), JSON.stringify(["pages.edit", "posts.edit"]), "bara två behörigheter");
      t.equal(JSON.stringify(role.permissions["pages.edit"]), JSON.stringify(["home"]), "bara sidan home");
      state.roleId = role.id;
    });

    await t.step("inbjudan med den egna rollen → mejl → medlemmen accepterar och loggas in", async () => {
      const page = state.op;
      await page.goto(`${base}/medlemmar`, { waitUntil: "networkidle" });
      await page.locator("#invite-email").fill(memberEmail);
      await page.locator("#invite-role").selectOption(`custom:${state.roleId}`);
      await page.getByRole("button", { name: "Skicka inbjudan" }).click();
      await page.waitForURL((u) => u.searchParams.has("invited"), { timeout: 20000 });
      const mail = await t.waitForMail({ to: memberEmail, subject: /bjudit in/i, since: state.since });
      t.includes(`${mail.text}`, roleName, "mejlet nämner rollen");
      const link = t.mailLink(mail, /\/invite\?token=/);
      state.member = await t.browserContext();
      const mp = await t.page(state.member);
      await mp.goto(link, { waitUntil: "networkidle" });
      await mp.locator("#name").fill(memberName);
      await mp.locator("#password").fill(memberPassword);
      await mp.getByRole("button", { name: "Acceptera" }).click();
      await mp.waitForURL((u) => u.pathname.startsWith("/admin"), { timeout: 20000 });
      const [m] = await t.sql(
        "select m.role, m.custom_role_id from memberships m join users u on u.id = m.user_id where u.email = $1 and m.site_id = $2",
        [memberEmail, main.id],
      );
      t.equal(m.custom_role_id, state.roleId, "medlemskapet bär rollen");
      state.mp = mp;
    });

    await t.step("medlemmen ser bara tillåtna menyer och sidor", async () => {
      const page = state.mp;
      await page.goto(base, { waitUntil: "networkidle" });
      const labels = await navLabels(page);
      for (const ok of ["Översikt", "Sidor", "Inlägg"]) t.assert(labels.includes(ok), `menyn har ${ok} (${labels.join(", ")})`);
      for (const no of ["Tjänster & priser", "SEO & Trafik", "Media", "Förfrågningar", "Medlemmar", "Roller", "Inställningar", "Integration", "Medarbetare", "Samlingar"]) {
        t.assert(!labels.includes(no), `menyn saknar ${no}`);
      }
      await page.goto(`${base}/pages`, { waitUntil: "networkidle" });
      const body = await page.locator("main").innerText();
      t.includes(body, "Startsida", "sidlistan: Startsida");
      t.excludes(body, "Om oss", "sidlistan: inte Om oss");
    });

    await t.step("direkt-URL nekas enligt kontraktet (forbidden-permission, owner-only, 404)", async () => {
      state.session = await t.login({ email: memberEmail, password: memberPassword });
      const s = state.session;
      const forbidden = async (path) => {
        const res = await s.fetch(path);
        t.equal(res.status, 307, `${path} omdirigeras`);
        return res.headers.get("location") ?? "";
      };
      t.includes(await forbidden(`/admin/sites/${main.id}/pages/${main.about.id}`), "forbidden-permission", "annan sida");
      t.includes(await forbidden(`/admin/sites/${main.id}/services`), "forbidden-permission", "tjänster");
      t.includes(await forbidden(`/admin/sites/${main.id}/samlingar/medarbetare`), "forbidden-permission", "samling");
      t.includes(await forbidden(`/admin/sites/${main.id}/media`), "forbidden-permission", "media");
      t.includes(await forbidden(`/admin/sites/${main.id}/historik?typ=page&id=${main.about.id}`), "forbidden-permission", "historik för annan sida");
      t.includes(await forbidden(`/admin/sites/${main.id}/roller`), "owner-only", "roller");
      t.includes(await forbidden(`/admin/sites/${main.id}/installningar`), "owner-only", "inställningar");
      t.equal((await s.fetch(`/admin/sites/${main.id}/pages/00000000-0000-4000-8000-000000000000`)).status, 404, "okänd sida: 404");
      t.equal((await s.fetch(`/admin/sites/${main.id}/pages/${main.home.id}`)).status, 200, "tillåten sida: 200");
      t.equal((await s.fetch(`/admin/sites/${main.id}/posts`)).status, 200, "inlägg: 200");
      const history = await s.text(`/admin/sites/${main.id}/historik?typ=page&id=${main.home.id}`);
      t.equal(history.status, 200, "historik för tillåten sida: 200");
      t.excludes(history.text, 'data-testid="history-restore"', "ingen Återställ-knapp utan history.restore");
    });

    await t.step("server action: samma updateBlocks som redaktören får göra nekas för medlemmen (Om oss)", async () => {
      // Fånga redaktörens riktiga anrop från sidredigeraren (släpps aldrig iväg) …
      const editorCtx = await t.loggedInContext(accounts.editor);
      const ep = await t.page(editorCtx);
      await ep.goto(`${base}/pages/${main.about.id}`, { waitUntil: "networkidle" });
      await ep.locator(`[id="${omTitleId}"]`).fill(`Otillåten ${stamp}`);
      const captured = await captureServerAction(ep, () => ep.getByRole("button", { name: "Spara hela sidan" }).click());
      const draftsFor = async () =>
        (await t.sql("select count(*)::int as n from content_drafts where site_id = $1 and entity_id = $2", [main.id, main.about.id]))[0].n;
      const before = await draftsFor();
      // … och skicka det som medlemmen.
      const denied = await replayServerAction(t, state.session, captured);
      t.assert(denied.status === 200 || denied.status === 303 || denied.status === 307, `svarsstatus ${denied.status}`);
      t.equal(await draftsFor(), before, "inget utkast skapades för Om oss");
      t.includes(denied.text, '"ok":false', "actionen svarade ok:false");
      // Kontroll att uppspelningen fungerar: samma anrop som redaktören skapar utkastet.
      const editorSession = await t.login(accounts.editor);
      await replayServerAction(t, editorSession, captured);
      t.equal(await draftsFor(), before + 1, "redaktörens uppspelning skapade utkastet (mekanismen fungerar)");
      await t.sql("delete from content_drafts where site_id = $1 and entity_id = $2", [main.id, main.about.id]);
      const om = await apiBlock(t, "om.title", { apiKey: main.apiKey, slug: "om-oss" });
      t.excludes(om.value, "Otillåten", "API:t orört");
    });

    await t.step("medlemmen sparar utkast på Startsida men kan inte publicera eller schemalägga", async () => {
      const page = state.mp;
      state.memberValue = `Skribentens förslag ${stamp}`;
      state.liveSubtitle = (await apiBlock(t, "hero.subtitle", { apiKey: main.apiKey })).value;
      await page.goto(`${base}/pages/${main.home.id}`, { waitUntil: "networkidle" });
      await page.locator(`[id="${subtitleId}"]`).fill(state.memberValue);
      await page.getByRole("button", { name: "Spara hela sidan" }).click();
      await waitToast(page, "Utkast sparat");
      await dismissToasts(page);
      t.equal(await page.getByTestId("draft-publish").count(), 0, "ingen Publicera-knapp");
      t.equal(await page.getByTestId("draft-schedule").count(), 0, "ingen Schemalägg-knapp");
      t.equal(await page.getByTestId("draft-request-publish").count(), 1, "Begär publicering finns");
      t.equal((await apiBlock(t, "hero.subtitle", { apiKey: main.apiKey })).value, state.liveSubtitle, "API:t oförändrat");
    });

    await t.step("\"Begär publicering\" → märke + mejl till ägaren", async () => {
      const page = state.mp;
      const since = new Date().toISOString();
      await page.getByTestId("draft-request-publish").click();
      await waitToast(page, /begär|skickad|meddela/i);
      await page.getByTestId("draft-request-status").filter({ hasText: `Publicering begärd av ${memberName}` }).waitFor();
      const mail = await t.waitForMail({ to: accounts.owner.email, subject: /vill publicera/i, since });
      t.includes(mail.subject, memberName, "mejlets ämne nämner skribenten");
      t.includes(mail.subject, "E2E Testsajt", "…och sajten");
      // Granskningen, fynd 8 (migration 0017): utskicket räknas i medlemmens kvot för sajten.
      const [quota] = await t.sql(
        "select q.count from publish_request_quota q join users u on u.id = q.user_id where u.email = $1 and q.site_id = $2",
        [memberEmail, main.id],
      );
      t.equal(quota?.count, 1, "mejlkvoten räknade ett utskick");
    });

    await t.step("ägaren ser begäran i översikten, granskar och publicerar → API uppdaterat, begäran borta", async () => {
      const page = state.op;
      await page.goto(base, { waitUntil: "networkidle" });
      const row = page.getByTestId("publish-request-row").filter({ hasText: memberName });
      await row.waitFor();
      t.includes(await row.innerText(), "Startsida", "begäran gäller Startsida");
      await row.getByRole("link", { name: "Granska" }).click();
      await page.waitForURL((u) => u.pathname.endsWith(`/pages/${main.home.id}`), { timeout: 20000 });
      t.equal(await page.locator(`[id="${subtitleId}"]`).inputValue(), state.memberValue, "ägaren ser skribentens utkast");
      // Skribenten får inte publicera ens via server action: ägarens Publicera-anrop fångas och skickas som skribenten.
      const publishCall = await captureServerAction(page, () => page.getByTestId("draft-publish").click());
      const denied = await replayServerAction(t, state.session, publishCall);
      t.includes(denied.text, '"ok":false', "publicering som skribent: ok:false");
      t.equal((await apiBlock(t, "hero.subtitle", { apiKey: main.apiKey })).value, state.liveSubtitle, "API:t oförändrat efter skribentens försök");
      t.equal((await t.sql("select count(*)::int as n from content_drafts where site_id = $1 and entity_id = $2", [main.id, main.home.id]))[0].n, 1, "utkastet finns kvar");
      await page.reload({ waitUntil: "networkidle" });
      await dismissToasts(page);
      await page.getByTestId("draft-publish").click();
      await waitToast(page, "Publicerat");
      t.equal((await apiBlock(t, "hero.subtitle", { apiKey: main.apiKey })).value, state.memberValue, "API:t visar skribentens text");
      t.equal((await t.sql("select count(*)::int as n from publish_requests where site_id = $1", [main.id]))[0].n, 0, "begäran borttagen");
      await page.goto(base, { waitUntil: "networkidle" });
      t.equal(await page.getByTestId("publish-request-row").count(), 0, "översikten: inget väntar");
    });

    await t.step("redaktör och ägare oförändrade (fulla menyer, publicera, ägarsidor bara för ägaren)", async () => {
      const editorCtx = await t.loggedInContext(accounts.editor);
      const ep = await t.page(editorCtx);
      await ep.goto(base, { waitUntil: "networkidle" });
      const labels = await navLabels(ep);
      for (const ok of ["Sidor", "Inlägg", "Tjänster & priser", "SEO & Trafik", "Media", "Förfrågningar", "Medarbetare"]) t.assert(labels.includes(ok), `redaktörens meny har ${ok}`);
      for (const no of ["Medlemmar", "Roller", "Inställningar"]) t.assert(!labels.includes(no), `redaktörens meny saknar ${no}`);
      const s = await t.login(accounts.editor);
      t.equal((await s.fetch(`/admin/sites/${main.id}/pages/${main.about.id}`)).status, 200, "redaktören: Om oss");
      t.includes((await s.fetch(`/admin/sites/${main.id}/roller`)).headers.get("location") ?? "", "owner-only", "redaktören: roller stängt");
      const ownerLabels = await navLabels(state.op);
      for (const ok of ["Medlemmar", "Roller", "Inställningar", "Tjänster & priser"]) t.assert(ownerLabels.includes(ok), `ägarens meny har ${ok}`);
    });

    await t.step("tenant-isolering: medlem i annan sajt når inget nytt på huvudsajten, och tvärtom", async () => {
      const other = await t.login(accounts.annanOwner);
      for (const path of ["samlingar", "samlingar/medarbetare", "roller", `historik?typ=page&id=${main.home.id}`, "oversattningar", `pages/${main.home.id}?locale=en`]) {
        const res = await other.fetch(`/admin/sites/${main.id}/${path}`);
        t.equal(res.status, 307, `annan ägare: ${path} omdirigeras`);
        t.includes(res.headers.get("location") ?? "", "forbidden", `annan ägare: ${path} nekas`);
      }
      const back = await state.session.fetch(`/admin/sites/${annan.id}/pages`);
      t.includes(back.headers.get("location") ?? "", "forbidden", "skribenten når inte annans sajt");
      const foreignKey = await apiAt(t, `/api/v1/sites/${main.slug}/collections`, annan.apiKey);
      t.assert(foreignKey.status === 401 || foreignKey.status === 403 || foreignKey.status === 404, `annans API-nyckel mot huvudsajtens samlingar: ${foreignKey.status}`);
    });
  } finally {
    await t.sql("delete from content_drafts where site_id = $1", [main.id]);
    await t.sql("delete from publish_requests where site_id = $1", [main.id]);
    await t.sql("update sites set draft_mode = false where id = $1", [main.id]);
  }
}
