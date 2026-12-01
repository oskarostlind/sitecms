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

const ERROR_MESSAGES: Record<string, string> = {
  missing: "Fyll i ett namn för sajten.",
  "confirm-name": "Skriv sajtens namn exakt som det står för att bekräfta borttagningen.",
  "notify-email": "E-postadressen för förfrågningar ser inte giltig ut.",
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
      ? (ERROR_MESSAGES[error] ?? "Något gick fel. Försök igen.")
      : null;
  // Det förhandsgranskningen faller tillbaka på när fältet är tomt (domän → revalidate-URL).
  const previewFallback = previewBaseUrl({ domain: site.domain, revalidateUrl: site.revalidateUrl });

  return (
    <div className="max-w-3xl">
      {reveal ? <ConsumeReveal /> : null}
      <PageHeader title="Inställningar" description={`Grundinställningar, revalidation och API-nycklar för ${site.name}.`} />

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Grundinställningar</CardTitle>
            <CardDescription>Namn, domän och webhook-URL:en som kundens sajt hämtar nytt innehåll från.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {errorMessage ? <Alert tone="danger">{errorMessage}</Alert> : null}
            {success === "1" ? <Alert tone="success">Inställningarna har sparats.</Alert> : null}

            <form action={updateSiteSettings.bind(null, siteId)} className="space-y-4">
              <Field htmlFor="name" label="Namn" required>
                <Input id="name" name="name" type="text" required defaultValue={site.name} />
              </Field>

              <Field htmlFor="domain" label="Domän" hint="T.ex. exempel.se – utan https://.">
                <Input id="domain" name="domain" type="text" defaultValue={site.domain ?? ""} placeholder="T.ex. exempel.se" />
              </Field>

              <Field
                htmlFor="revalidateUrl"
                label="Revalidate-URL"
                hint="Anropas (signerat med API-nyckeln) varje gång innehåll sparas, så kundens sajt visar nytt innehåll direkt. Fungerar även med ett webbhotells deploy hook."
              >
                <Input
                  id="revalidateUrl"
                  name="revalidateUrl"
                  type="text"
                  defaultValue={site.revalidateUrl ?? ""}
                  placeholder="https://kundsajt.se/api/sitecms/revalidate"
                  className="font-mono"
                />
              </Field>

              <Field
                htmlFor="previewUrl"
                label="Adress för förhandsgranskning"
                error={error === "preview-url-invalid" ? PREVIEW_URL_ERROR_MESSAGES["preview-url-invalid"] : undefined}
                hint={
                  <>
                    Sajten som visas bredvid fälten när du förhandsgranskar en sida, t.ex. en testadress hos
                    webbhotellet. Börjar med https:// (eller http://localhost när du utvecklar).{" "}
                    {previewFallback ? (
                      <>
                        Lämna tomt för att använda <span className="font-mono">{previewFallback}</span>.
                      </>
                    ) : (
                      "Lämna tomt för att använda sajtens domän."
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
                  placeholder={previewFallback ?? "https://min-sajt.vercel.app"}
                  invalid={error === "preview-url-invalid"}
                  className="font-mono"
                />
              </Field>

              <Field
                htmlFor="notifyEmail"
                label="E-post för offertförfrågningar"
                hint="Nya förfrågningar från sajtens formulär mejlas hit (svara-till = kunden). Lämna tomt för att bara spara dem under Förfrågningar."
              >
                <Input
                  id="notifyEmail"
                  name="notifyEmail"
                  type="email"
                  defaultValue={site.notifyEmail ?? ""}
                  placeholder="offert@kundensajt.se"
                />
              </Field>

              <SubmitButton pendingText="Sparar…">Spara</SubmitButton>
            </form>
          </CardContent>
        </Card>

        <Card id="utkastlage" className="scroll-mt-20" data-testid="draft-mode-card">
          <CardHeader>
            <CardTitle>Utkastläge</CardTitle>
            <CardDescription>
              När utkastläget är på sparas ändringar som utkast. De syns på sajten först när någon klickar på
              Publicera – eller vid en tid ni schemalägger. När det är av går varje sparning ut på sajten direkt.
              Oavsett läge sparas varje publicerad version i historiken så att den går att återställa.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {draftmode === "on" ? <Alert tone="success">Utkastläget är på. Spara skriver nu utkast.</Alert> : null}
            {draftmode === "off" ? <Alert tone="success">Utkastläget är av. Spara går nu ut på sajten direkt.</Alert> : null}
            {draftmode === "failed" ? (
              <Alert tone="danger">
                Alla utkast kunde inte publiceras, så utkastläget är fortfarande på. Öppna utkasten från översikten och
                publicera eller förkasta dem, och försök sedan igen.
              </Alert>
            ) : null}

            {draftmode === "confirm" && draftCount > 0 ? (
              <div data-testid="draft-mode-confirm" className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
                <p className="text-sm text-amber-900">
                  {draftCount === 1 ? "Det finns 1 opublicerat utkast" : `Det finns ${draftCount} opublicerade utkast`}. Vad ska
                  hända med {draftCount === 1 ? "det" : "dem"} när utkastläget slås av? Schemalagda publiceringar tas också bort.
                </p>
                <div className="flex flex-wrap gap-2">
                  <form action={setDraftMode.bind(null, siteId)}>
                    <input type="hidden" name="resolve" value="publish" />
                    <SubmitButton pendingText="Publicerar…" data-testid="draft-mode-publish-all">
                      Publicera alla och slå av
                    </SubmitButton>
                  </form>
                  <form action={setDraftMode.bind(null, siteId)}>
                    <input type="hidden" name="resolve" value="discard" />
                    <ConfirmButton
                      data-testid="draft-mode-discard-all"
                      confirmText="Förkasta alla utkast? Ändringarna som inte är publicerade försvinner."
                    >
                      Förkasta alla och slå av
                    </ConfirmButton>
                  </form>
                  <a
                    href={`/admin/sites/${siteId}/installningar#utkastlage`}
                    className="inline-flex h-10 items-center rounded-lg px-4 text-sm font-medium text-neutral-700 hover:bg-white"
                  >
                    Avbryt
                  </a>
                </div>
              </div>
            ) : (
              <form action={setDraftMode.bind(null, siteId)} className="space-y-4">
                <Checkbox
                  id="draftMode"
                  name="draftMode"
                  defaultChecked={site.draftMode}
                  label="Spara som utkast och publicera separat"
                  description="Rekommenderas när flera redigerar sajten eller när ändringar ska granskas innan de syns."
                  data-testid="draft-mode-toggle"
                />
                <SubmitButton variant="secondary" pendingText="Sparar…" data-testid="draft-mode-save">
                  Spara utkastläge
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
            <CardTitle>Revalidate-hemlighet (äldre integrationer)</CardTitle>
            <CardDescription>Behövs bara för integrationer byggda före sitecms-next 0.3, som kontrollerar CMS_REVALIDATE_SECRET. Nya integrationer verifierar anropen med API-nyckeln.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert tone="info">
              {site.revalidateSecret
                ? "En hemlighet är konfigurerad. Regenerera bara om du misstänker att den läckt — den gamla slutar fungera omedelbart."
                : "Ingen hemlighet konfigurerad — det behövs inte med sitecms-next 0.3 eller senare."}
            </Alert>

            {newSecret ? (
              <AdminRevealSecret
                title="Ny revalidate-hemlighet"
                description="Den gamla hemligheten slutade fungera direkt. Uppdatera kundens frontend-integration med det nya värdet nu."
                value={newSecret}
              />
            ) : null}

            <form action={regenerateRevalidateSecret.bind(null, siteId)}>
              <ConfirmButton
                variant="secondary"
                confirmText="Regenerera hemligheten? Den gamla hemligheten slutar fungera omedelbart."
              >
                {site.revalidateSecret ? "Regenerera hemlighet" : "Generera hemlighet"}
              </ConfirmButton>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>API-nycklar</CardTitle>
            <CardDescription>
              Varje nyckel ger full läs-/skrivåtkomst till sajtens innehåll via API:et. Tar du bort en nyckel slutar
              alla integrationer som använder den att fungera omedelbart.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {deleted === "1" ? <Alert tone="success">API-nyckeln togs bort.</Alert> : null}

            {newKey ? (
              <AdminRevealSecret
                title="Ny API-nyckel"
                description={`Nyckeln "${newKeyName ?? ""}" skapades. Ge den till den integration som ska använda den.`}
                value={newKey}
              />
            ) : null}

            {keys.length === 0 ? (
              <p className="text-sm text-neutral-500">Inga API-nycklar ännu.</p>
            ) : (
              <Table>
                <Thead>
                  <Tr hover={false}>
                    <Th>Namn</Th>
                    <Th>Nyckel</Th>
                    <Th>Skapad</Th>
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
                      <Td className="whitespace-nowrap text-neutral-500">{formatDateTime(k.createdAt)}</Td>
                      <Td className="text-right">
                        <form action={deleteApiKey.bind(null, siteId, k.id)}>
                          <ConfirmButton
                            variant="danger"
                            size="sm"
                            confirmText={`Ta bort nyckeln "${k.name}"? Integrationer som använder den slutar fungera omedelbart.`}
                          >
                            Ta bort
                          </ConfirmButton>
                        </form>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            )}

            <form action={createApiKey.bind(null, siteId)} className="flex flex-wrap items-end gap-3">
              <Field htmlFor="keyName" label="Namn på ny nyckel" className="min-w-[200px] flex-1">
                <Input id="keyName" name="name" type="text" required placeholder="T.ex. Frontend-integration" />
              </Field>
              <SubmitButton variant="secondary" pendingText="Skapar…">
                + Skapa nyckel
              </SubmitButton>
            </form>
          </CardContent>
        </Card>

        <Card className="border-red-200">
          <CardHeader>
            <CardTitle>Ta bort sajten</CardTitle>
            <CardDescription>
              Tar bort sajten med alla sidor, fält, inlägg, tjänster, SEO-inställningar, API-nycklar och
              medlemskap. Det går inte att ångra.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form action={removeSite.bind(null, siteId)} className="flex flex-wrap items-end gap-3" aria-label="Ta bort sajten">
              <Field htmlFor="confirmName" label={`Skriv "${site.name}" för att bekräfta`} className="min-w-[240px] flex-1">
                <Input id="confirmName" name="confirmName" type="text" required autoComplete="off" placeholder={site.name} />
              </Field>
              <ConfirmButton confirmText={`Ta bort sajten "${site.name}" permanent? Allt innehåll försvinner.`}>
                Ta bort sajten
              </ConfirmButton>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
