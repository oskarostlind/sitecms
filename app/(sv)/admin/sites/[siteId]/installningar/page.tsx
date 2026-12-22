import { notFound } from "next/navigation";
import { readReveal } from "@/lib/reveal-flash";
import { maskApiKey } from "@/lib/api-keys";
import { REVALIDATE_URL_ERROR_MESSAGES } from "@/lib/webhook-url";
import { PREVIEW_URL_ERROR_MESSAGES, previewBaseUrl } from "@/lib/preview";
import { ConsumeReveal } from "@/components/admin/ConsumeReveal";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { apiKeys, sites } from "@/lib/db/schema";
import { requireSiteOwner } from "@/lib/guard";
import {
  updateSiteSettings,
  regenerateRevalidateSecret,
  createApiKey,
  deleteApiKey,
  removeSite,
} from "@/lib/actions/sites";
import { setDraftMode } from "@/lib/actions/content";
import { listDrafts } from "@/lib/content/store";
import { formatDateTime } from "@/lib/format";
import { tx, type UiText } from "@/lib/ui-lang";
import { getT } from "@/lib/ui-lang-server";
import { ConfirmButton } from "@/components/content/ConfirmButton";
import { AdminRevealSecret } from "@/components/admin/AdminRevealSecret";
import { LocaleSettingsCard, isLocaleError } from "@/components/admin/LocaleSettingsCard";
import { siteLocaleSettings } from "@/lib/i18n/locales";
import { countTranslationsByLocale } from "@/lib/i18n/store";
import {
  Alert,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  Field,
  Input,
  PageHeader,
  fieldIds,
  SubmitButton,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
} from "@/components/ui";

const ERROR_MESSAGES: Record<string, UiText> = {
  missing: tx("Fyll i ett namn för sajten.", "Enter a name for the site."),
  "confirm-name": tx("Skriv sajtens namn exakt som det står för att bekräfta borttagningen.", "Type the site's name exactly as shown to confirm deletion."),
  "notify-email": tx("E-postadressen för förfrågningar ser inte giltig ut.", "The email address for quote requests doesn't look valid."),
  ...REVALIDATE_URL_ERROR_MESSAGES,
  ...PREVIEW_URL_ERROR_MESSAGES,
};

export default async function SiteSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string }>;
  searchParams: Promise<{
    error?: string;
    success?: string;
    deleted?: string;
    draftmode?: string;
    locale?: string;
  }>;
}) {
  const { siteId } = await params;
  await requireSiteOwner(siteId);
  const { error, success, deleted, draftmode, locale: localeFlash } = await searchParams;
  // Nya hemligheter kommer från den krypterade engångscookien — aldrig från URL:en.
  const reveal = await readReveal(`site:${siteId}`);
  const newSecret = reveal?.revalidateSecret;
  const newKey = reveal?.apiKey;
  const newKeyName = reveal?.apiKeyName;

  const [site] = await db.select().from(sites).where(eq(sites.id, siteId)).limit(1);
  if (!site) notFound();
  const t = await getT();

  const draftCount = draftmode === "confirm" || draftmode === "failed" ? (await listDrafts(siteId)).length : 0;
  const translationCounts = await countTranslationsByLocale(siteId);

  const keys = await db
    .select()
    .from(apiKeys)
    .where(eq(apiKeys.siteId, siteId))
    .orderBy(desc(apiKeys.createdAt));

  // Fel i förhandsgranskningsadressen visas vid fältet i stället för överst.
  // Språkfel (locale-*) visas i avsnittet Språk.
  const errorMessage =
    error && error !== "preview-url-invalid" && !isLocaleError(error)
      ? t(ERROR_MESSAGES[error] ?? tx("Något gick fel. Försök igen.", "Something went wrong. Try again."))
      : null;
  // Det förhandsgranskningen faller tillbaka på när fältet är tomt (domän → revalidate-URL).
  const previewFallback = previewBaseUrl({ domain: site.domain, revalidateUrl: site.revalidateUrl });

  return (
    <div className="max-w-3xl">
      {reveal ? <ConsumeReveal /> : null}
      <PageHeader
        title={t("Inställningar", "Settings")}
        description={t(`Grundinställningar, revalidation och API-nycklar för ${site.name}.`, `General settings, revalidation and API keys for ${site.name}.`)}
      />

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>{t("Grundinställningar", "General settings")}</CardTitle>
            <CardDescription>
              {t(
                "Namn, domän och webhook-URL:en som kundens sajt hämtar nytt innehåll från.",
                "Name, domain and the webhook URL from which the customer's site fetches new content.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {errorMessage ? <Alert tone="danger">{errorMessage}</Alert> : null}
            {success === "1" ? <Alert tone="success">{t("Inställningarna har sparats.", "Settings saved.")}</Alert> : null}

            <form action={updateSiteSettings.bind(null, siteId)} className="space-y-4">
              <Field htmlFor="name" label={t("Namn", "Name")} required>
                <Input id="name" name="name" type="text" required defaultValue={site.name} />
              </Field>

              <Field htmlFor="domain" label={t("Domän", "Domain")} hint={t("T.ex. exempel.se – utan https://.", "E.g. example.com – without https://.")}>
                <Input id="domain" name="domain" type="text" defaultValue={site.domain ?? ""} placeholder={t("T.ex. exempel.se", "E.g. example.com")} />
              </Field>

              <Field
                htmlFor="revalidateUrl"
                label={t("Revalidate-URL", "Revalidate URL")}
                hint={t(
                  "Anropas (signerat med API-nyckeln) varje gång innehåll sparas, så kundens sajt visar nytt innehåll direkt. Fungerar även med ett webbhotells deploy hook.",
                  "Called (signed with the API key) every time content is saved, so the customer's site shows new content right away. Also works with a host's deploy hook.",
                )}
              >
                <Input
                  id="revalidateUrl"
                  name="revalidateUrl"
                  type="text"
                  defaultValue={site.revalidateUrl ?? ""}
                  placeholder={t("https://kundsajt.se/api/sitecms/revalidate", "https://customer-site.com/api/sitecms/revalidate")}
                  className="font-mono"
                />
              </Field>

              <Field
                htmlFor="previewUrl"
                label={t("Adress för förhandsgranskning", "Preview address")}
                error={error === "preview-url-invalid" ? t(PREVIEW_URL_ERROR_MESSAGES["preview-url-invalid"]) : undefined}
                hint={
                  <>
                    {t(
                      "Sajten som visas bredvid fälten när du förhandsgranskar en sida, t.ex. en testadress hos webbhotellet. Börjar med https:// (eller http://localhost när du utvecklar).",
                      "The site shown next to the fields when you preview a page, e.g. a test address at your host. Starts with https:// (or http://localhost while developing).",
                    )}{" "}
                    {previewFallback ? (
                      <>
                        {t("Lämna tomt för att använda", "Leave empty to use")} <span className="font-mono">{previewFallback}</span>.
                      </>
                    ) : (
                      t("Lämna tomt för att använda sajtens domän.", "Leave empty to use the site's domain.")
                    )}
                  </>
                }
              >
                <Input
                  id="previewUrl"
                  name="previewUrl"
                  type="text"
                  inputMode="url"
                  autoComplete="off"
                  spellCheck={false}
                  defaultValue={site.previewUrl ?? ""}
                  aria-describedby={
                    error === "preview-url-invalid"
                      ? `${fieldIds("previewUrl").hintId} ${fieldIds("previewUrl").errorId}`
                      : fieldIds("previewUrl").hintId
                  }
                  placeholder={previewFallback ?? t("https://min-sajt.vercel.app", "https://my-site.vercel.app")}
                  invalid={error === "preview-url-invalid"}
                  className="font-mono"
                />
              </Field>

              <Field
                htmlFor="notifyEmail"
                label={t("E-post för offertförfrågningar", "Email for quote requests")}
                hint={t(
                  "Nya förfrågningar från sajtens formulär mejlas hit (svara-till = kunden). Lämna tomt för att bara spara dem under Förfrågningar.",
                  "New requests from the site's forms are emailed here (reply-to = the customer). Leave empty to only save them under Quote requests.",
                )}
              >
                <Input
                  id="notifyEmail"
                  name="notifyEmail"
                  type="email"
                  defaultValue={site.notifyEmail ?? ""}
                  placeholder={t("offert@kundensajt.se", "quotes@customer-site.com")}
                />
              </Field>

              <SubmitButton pendingText={t("Sparar…", "Saving…")}>{t("Spara", "Save")}</SubmitButton>
            </form>
          </CardContent>
        </Card>

        <Card id="utkastlage" className="scroll-mt-20" data-testid="draft-mode-card">
          <CardHeader>
            <CardTitle>{t("Utkastläge", "Draft mode")}</CardTitle>
            <CardDescription>
              {t(
                "När utkastläget är på sparas ändringar som utkast. De syns på sajten först när någon klickar på Publicera – eller vid en tid ni schemalägger. När det är av går varje sparning ut på sajten direkt. Oavsett läge sparas varje publicerad version i historiken så att den går att återställa.",
                "When draft mode is on, changes are saved as drafts. They appear on the site only when someone clicks Publish – or at a time you schedule. When it is off, every save goes straight to the site. In either mode, every published version is kept in the history so it can be restored.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {draftmode === "on" ? <Alert tone="success">{t("Utkastläget är på. Spara skriver nu utkast.", "Draft mode is on. Save now writes drafts.")}</Alert> : null}
            {draftmode === "off" ? <Alert tone="success">{t("Utkastläget är av. Spara går nu ut på sajten direkt.", "Draft mode is off. Save now goes straight to the site.")}</Alert> : null}
            {draftmode === "failed" ? (
              <Alert tone="danger">
                {t(
                  "Alla utkast kunde inte publiceras, så utkastläget är fortfarande på. Öppna utkasten från översikten och publicera eller förkasta dem, och försök sedan igen.",
                  "Not all drafts could be published, so draft mode is still on. Open the drafts from the overview and publish or discard them, then try again.",
                )}
              </Alert>
            ) : null}

            {draftmode === "confirm" && draftCount > 0 ? (
              <div data-testid="draft-mode-confirm" className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
                <p className="text-sm text-amber-900">
                  {draftCount === 1
                    ? t("Det finns 1 opublicerat utkast", "There is 1 unpublished draft")
                    : t(`Det finns ${draftCount} opublicerade utkast`, `There are ${draftCount} unpublished drafts`)}
                  {t(
                    `. Vad ska hända med ${draftCount === 1 ? "det" : "dem"} när utkastläget slås av? Schemalagda publiceringar tas också bort.`,
                    `. What should happen to ${draftCount === 1 ? "it" : "them"} when draft mode is turned off? Scheduled publishing is also removed.`,
                  )}
                </p>
                <div className="flex flex-wrap gap-2">
                  <form action={setDraftMode.bind(null, siteId)}>
                    <input type="hidden" name="resolve" value="publish" />
                    <SubmitButton pendingText={t("Publicerar…", "Publishing…")} data-testid="draft-mode-publish-all">
                      {t("Publicera alla och slå av", "Publish all and turn off")}
                    </SubmitButton>
                  </form>
                  <form action={setDraftMode.bind(null, siteId)}>
                    <input type="hidden" name="resolve" value="discard" />
                    <ConfirmButton
                      data-testid="draft-mode-discard-all"
                      confirmText={t("Förkasta alla utkast? Ändringarna som inte är publicerade försvinner.", "Discard all drafts? Unpublished changes will be lost.")}
                    >
                      {t("Förkasta alla och slå av", "Discard all and turn off")}
                    </ConfirmButton>
                  </form>
                  <a
                    href={`/admin/sites/${siteId}/installningar#utkastlage`}
                    className="inline-flex h-10 items-center rounded-lg px-4 text-sm font-medium text-neutral-700 hover:bg-white"
                  >
                    {t("Avbryt", "Cancel")}
                  </a>
                </div>
              </div>
            ) : (
              <form action={setDraftMode.bind(null, siteId)} className="space-y-4">
                <Checkbox
                  id="draftMode"
                  name="draftMode"
                  defaultChecked={site.draftMode}
                  label={t("Spara som utkast och publicera separat", "Save as draft and publish separately")}
                  description={t(
                    "Rekommenderas när flera redigerar sajten eller när ändringar ska granskas innan de syns.",
                    "Recommended when several people edit the site or changes need review before they appear.",
                  )}
                  data-testid="draft-mode-toggle"
                />
                <SubmitButton variant="secondary" pendingText={t("Sparar…", "Saving…")} data-testid="draft-mode-save">
                  {t("Spara utkastläge", "Save draft mode")}
                </SubmitButton>
              </form>
            )}
          </CardContent>
        </Card>

        <LocaleSettingsCard
          siteId={siteId}
          settings={siteLocaleSettings(site)}
          translationCounts={translationCounts}
          error={error}
          flash={localeFlash}
        />

        <Card>
          <CardHeader>
            <CardTitle>{t("Revalidate-hemlighet (äldre integrationer)", "Revalidate secret (older integrations)")}</CardTitle>
            <CardDescription>
              {t(
                "Behövs bara för integrationer byggda före sitecms-next 0.3, som kontrollerar CMS_REVALIDATE_SECRET. Nya integrationer verifierar anropen med API-nyckeln.",
                "Only needed for integrations built before sitecms-next 0.3, which check CMS_REVALIDATE_SECRET. New integrations verify requests with the API key.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert tone="info">
              {site.revalidateSecret
                ? t(
                    "En hemlighet är konfigurerad. Regenerera bara om du misstänker att den läckt — den gamla slutar fungera omedelbart.",
                    "A secret is configured. Only regenerate it if you suspect it has leaked — the old one stops working immediately.",
                  )
                : t(
                    "Ingen hemlighet konfigurerad — det behövs inte med sitecms-next 0.3 eller senare.",
                    "No secret configured — none is needed with sitecms-next 0.3 or later.",
                  )}
            </Alert>

            {newSecret ? (
              <AdminRevealSecret
                title={t("Ny revalidate-hemlighet", "New revalidate secret")}
                description={t(
                  "Den gamla hemligheten slutade fungera direkt. Uppdatera kundens frontend-integration med det nya värdet nu.",
                  "The old secret stopped working immediately. Update the customer's frontend integration with the new value now.",
                )}
                value={newSecret}
              />
            ) : null}

            <form action={regenerateRevalidateSecret.bind(null, siteId)}>
              <ConfirmButton
                variant="secondary"
                confirmText={t("Regenerera hemligheten? Den gamla hemligheten slutar fungera omedelbart.", "Regenerate the secret? The old secret stops working immediately.")}
              >
                {site.revalidateSecret ? t("Regenerera hemlighet", "Regenerate secret") : t("Generera hemlighet", "Generate secret")}
              </ConfirmButton>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("API-nycklar", "API keys")}</CardTitle>
            <CardDescription>
              {t(
                "Varje nyckel ger full läs-/skrivåtkomst till sajtens innehåll via API:et. Tar du bort en nyckel slutar alla integrationer som använder den att fungera omedelbart.",
                "Each key gives full read/write access to the site's content via the API. If you delete a key, all integrations using it stop working immediately.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {deleted === "1" ? <Alert tone="success">{t("API-nyckeln togs bort.", "The API key was deleted.")}</Alert> : null}

            {newKey ? (
              <AdminRevealSecret
                title={t("Ny API-nyckel", "New API key")}
                description={t(
                  `Nyckeln "${newKeyName ?? ""}" skapades. Ge den till den integration som ska använda den.`,
                  `The key "${newKeyName ?? ""}" was created. Give it to the integration that will use it.`,
                )}
                value={newKey}
              />
            ) : null}

            {keys.length === 0 ? (
              <p className="text-sm text-neutral-500">{t("Inga API-nycklar ännu.", "No API keys yet.")}</p>
            ) : (
              <Table>
                <Thead>
                  <Tr hover={false}>
                    <Th>{t("Namn", "Name")}</Th>
                    <Th>{t("Nyckel", "Key")}</Th>
                    <Th>{t("Skapad", "Created")}</Th>
                    <Th />
                  </Tr>
                </Thead>
                <Tbody>
                  {keys.map((k) => (
                    <Tr key={k.id}>
                      <Td className="max-w-[180px] truncate" title={k.name}>
                        {k.name}
                      </Td>
                      <Td>
                        <code className="font-mono text-xs text-neutral-700">{maskApiKey(k.keyHint)}</code>
                      </Td>
                      <Td className="whitespace-nowrap text-neutral-500">{formatDateTime(k.createdAt, t.lang)}</Td>
                      <Td className="text-right">
                        <form action={deleteApiKey.bind(null, siteId, k.id)}>
                          <ConfirmButton
                            variant="danger"
                            size="sm"
                            confirmText={t(
                              `Ta bort nyckeln "${k.name}"? Integrationer som använder den slutar fungera omedelbart.`,
                              `Delete the key "${k.name}"? Integrations that use it stop working immediately.`,
                            )}
                          >
                            {t("Ta bort", "Delete")}
                          </ConfirmButton>
                        </form>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            )}

            <form action={createApiKey.bind(null, siteId)} className="flex flex-wrap items-end gap-3">
              <Field htmlFor="keyName" label={t("Namn på ny nyckel", "Name of the new key")} className="min-w-[200px] flex-1">
                <Input id="keyName" name="name" type="text" required placeholder={t("T.ex. Frontend-integration", "E.g. Frontend integration")} />
              </Field>
              <SubmitButton variant="secondary" pendingText={t("Skapar…", "Creating…")}>
                {t("+ Skapa nyckel", "+ Create key")}
              </SubmitButton>
            </form>
          </CardContent>
        </Card>

        <Card className="border-red-200">
          <CardHeader>
            <CardTitle>{t("Ta bort sajten", "Delete the site")}</CardTitle>
            <CardDescription>
              {t(
                "Tar bort sajten med alla sidor, fält, inlägg, tjänster, SEO-inställningar, API-nycklar och medlemskap. Det går inte att ångra.",
                "Deletes the site with all pages, fields, posts, services, SEO settings, API keys and memberships. This can't be undone.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form action={removeSite.bind(null, siteId)} className="flex flex-wrap items-end gap-3" aria-label={t("Ta bort sajten", "Delete the site")}>
              <Field htmlFor="confirmName" label={t(`Skriv "${site.name}" för att bekräfta`, `Type "${site.name}" to confirm`)} className="min-w-[240px] flex-1">
                <Input id="confirmName" name="confirmName" type="text" required autoComplete="off" placeholder={site.name} />
              </Field>
              <ConfirmButton confirmText={t(`Ta bort sajten "${site.name}" permanent? Allt innehåll försvinner.`, `Permanently delete the site "${site.name}"? All content will be lost.`)}>
                {t("Ta bort sajten", "Delete the site")}
              </ConfirmButton>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
