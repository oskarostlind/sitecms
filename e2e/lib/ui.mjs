/**
 * Gemensamma hjälpare för scenarierna 11– (release 1.0): toaster, utkastläge, API-uppslag.
 * Bara verkliga klick/anrop — inget här skriver i databasen.
 */

/** Väntar på en toast vars text matchar `text` (sträng eller RegExp). */
export async function waitToast(page, text, { timeout = 20000 } = {}) {
  await page.getByLabel("Aviseringar").getByText(text).first().waitFor({ timeout });
}

/**
 * Stänger alla toaster med deras stängknapp. Toasten läggs ovanför sparraden (data-savebar) men kan
 * täcka fält ovanför den i ~5 s och pausar när musen är över den, så scenarierna stänger den före nästa klick.
 */
export async function dismissToasts(page) {
  const region = page.getByLabel("Aviseringar");
  for (let i = 0; i < 10; i++) {
    const close = region.getByRole("button", { name: "Stäng avisering" });
    if ((await close.count()) === 0) break;
    await close.first().click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(150);
  }
  await page.mouse.move(0, 0);
}

/** Ägaren slår på/av utkastläget under Inställningar (riktiga klick). Kräver att inga utkast finns vid avslag. */
export async function setDraftModeViaUi(t, page, siteId, on) {
  await page.goto(`${t.panelUrl}/admin/sites/${siteId}/installningar#utkastlage`, { waitUntil: "networkidle" });
  const toggle = page.locator("#draftMode");
  if ((await toggle.isChecked()) !== on) await toggle.click();
  await page.getByTestId("draft-mode-save").click();
  await page.waitForURL((u) => u.searchParams.has("draftmode"), { timeout: 20000 });
  return new URL(page.url()).searchParams.get("draftmode");
}

/** Datum + tid i svensk tid (det panelens schemaläggning tar emot) för `ms` millisekunder fram. */
export function stockholmInputs(msAhead) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Europe/Stockholm",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(Date.now() + msAhead))
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

/** Värdet för ett block i content-API:t (`/content`, valfri query). */
export async function apiBlock(t, key, { apiKey, slug = "home", query = "" }) {
  const res = await t.api(`/content${query}`, { key: apiKey });
  t.equal(res.status, 200, `GET /content${query}`);
  const page = res.data.pages.find((p) => p.slug === slug);
  return page?.blocks.find((b) => b.key === key) ?? null;
}

/** Kundsajtens text för ett data-testid på en sökväg. */
export async function siteText(t, path, testid) {
  return t.testids((await t.site(path)).text, testid)[0];
}

/** Ingen horisontell scroll i dokumentet (mobil). */
export async function horizontalOverflow(page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

/**
 * Råa svarsbyte från API:t (för byte-identitet). `prefix` = "/api/v1/site" (nyckelns sajt) eller
 * "/api/v1/sites/<slug>".
 */
export async function apiRaw(t, path, key, prefix = "/api/v1/site") {
  const res = await fetch(`${t.panelUrl}${prefix}${path}`, { headers: { "x-api-key": key }, signal: AbortSignal.timeout(30000) });
  return { status: res.status, text: await res.text() };
}

/** JSON från en godtycklig API-väg (t.ex. /api/v1/sites/<slug>/collections). */
export async function apiAt(t, fullPath, key) {
  const res = await fetch(`${t.panelUrl}${fullPath}`, { headers: { "x-api-key": key }, signal: AbortSignal.timeout(30000) });
  let data = null;
  try {
    data = await res.json();
  } catch {
    // inte JSON
  }
  return { status: res.status, data };
}

/**
 * Fångar en server action-begäran (Next-Action-id + kropp) som sidan gör vid ett klick, utan att
 * släppa iväg den (route.abort). Används för att skicka samma anrop med en annan användares session.
 */
export async function captureServerAction(page, trigger) {
  let captured = null;
  await page.route("**/*", async (route) => {
    const req = route.request();
    const action = req.headers()["next-action"];
    if (req.method() === "POST" && action && !captured) {
      captured = { url: req.url(), action, body: req.postData(), contentType: req.headers()["content-type"], tree: req.headers()["next-router-state-tree"] };
      await route.abort();
      return;
    }
    await route.continue();
  });
  await trigger();
  for (let i = 0; i < 50 && !captured; i++) await page.waitForTimeout(100);
  await page.unroute("**/*");
  if (!captured) throw new Error("ingen server action fångades");
  return captured;
}

/** Skickar en fångad server action med en annan sessions cookies. */
export async function replayServerAction(t, session, captured) {
  const res = await session.fetch(captured.url, {
    method: "POST",
    headers: {
      "next-action": captured.action,
      "content-type": captured.contentType ?? "text/plain;charset=UTF-8",
      accept: "text/x-component",
      origin: t.panelUrl,
      ...(captured.tree ? { "next-router-state-tree": captured.tree } : {}),
    },
    body: captured.body,
  });
  return { status: res.status, text: await res.text() };
}
