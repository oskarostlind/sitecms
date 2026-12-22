import { ArrowRight } from "lucide-react";
import { requireUser } from "@/lib/guard";
import { createSite } from "@/lib/actions/sites";
import { appUrl } from "@/lib/app-url";
import { AdminSiteForm } from "@/components/admin/AdminSiteForm";
import { AdminRevealSecret } from "@/components/admin/AdminRevealSecret";
import { CodeBlock } from "@/components/admin/CodeBlock";
import { ConsumeReveal } from "@/components/admin/ConsumeReveal";
import { readReveal } from "@/lib/reveal-flash";
import {
  envSnippet,
  initCommand,
  INIT_STEPS,
  INIT_STEPS_EN,
  isDefaultCmsUrl,
  maskKeyForDisplay as maskKey,
  snippetApiUrl,
} from "@/lib/integration-snippets";
import { Alert, ButtonLink, Card, CardContent, CardDescription, CardHeader, CardTitle, PageHeader } from "@/components/ui";
import { getT } from "@/lib/ui-lang-server";
import { tx, type UiText } from "@/lib/ui-lang";

const ERROR_MESSAGES: Record<string, UiText> = {
  missing: tx("Fyll i ett namn för sajten.", "Enter a name for the site."),
  "invalid-slug": tx("Kunde inte generera en giltig slug från namnet. Ange en slug manuellt.", "Could not generate a valid slug from the name. Enter a slug manually."),
  locked: tx("Ditt konto saknar ett aktivt abonnemang, så du kan inte skapa nya sajter just nu.", "Your account has no active subscription, so you cannot create new sites right now."),
  "site-limit": tx("Du har nått antalet sajter som ingår i din plan. Välj en större plan för att skapa fler.", "You have reached the number of sites included in your plan. Choose a larger plan to create more."),
};

/** Fel som löses på abonnemangssidan (docs/BILLING.md). */
const BILLING_ERRORS = new Set(["locked", "site-limit"]);

export default async function NewSitePage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    created?: string;
    siteId?: string;
  }>;
}) {
  await requireUser();
  const t = await getT();
  const { error, created, siteId } = await searchParams;

  // Nyckeln kommer från den krypterade engångscookien — aldrig från URL:en.
  const reveal = created === "1" && siteId ? await readReveal("new-site") : null;
  const key = reveal && reveal.siteId === siteId ? reveal.apiKey : undefined;
  const siteName = reveal && reveal.siteId === siteId ? reveal.siteName : undefined;

  const errorMessage = error ? t(ERROR_MESSAGES[error] ?? tx("Något gick fel. Försök igen.", "Something went wrong. Try again.")) : null;
  const showCreated = created === "1" && Boolean(siteId);
  const integrationHref = `/admin/sites/${siteId}/integration`;

  // Körs panelen på en annan adress än sitecms.se behöver kundsajten även CMS_API_URL.
  const cmsUrl = key ? await appUrl() : null;
  const extraEnv = cmsUrl && !isDefaultCmsUrl(cmsUrl) ? `\nCMS_API_URL=${snippetApiUrl(cmsUrl)}` : "";

  return (
    <div className="max-w-2xl">
      <PageHeader
        breadcrumbs={[{ label: t("Dina sajter", "Your sites"), href: "/admin" }, { label: t("Ny sajt", "New site") }]}
        title={t("Ny sajt", "New site")}
        description={t('Skapar sajten, en förstasida ("Startsida") och en API-nyckel.', 'Creates the site, a front page ("Home") and an API key.')}
      />

      {showCreated ? (
        <div className="space-y-4">
          <Alert tone="success">
            {t("Sajten", "The site")} {siteName ? <span className="font-medium">{siteName}</span> : null} {t("har skapats.", "has been created.")}
          </Alert>

          {key ? (
            <>
              <ConsumeReveal />
              <AdminRevealSecret
                title={t("API-nyckel", "API key")}
                description={t(
                  `Standardnyckel för "${siteName ?? "sajten"}". Den är det enda kundsajten behöver — den finns redan ifylld nedan.`,
                  `Default key for "${siteName ?? "the site"}". It is all the client site needs — it is already filled in below.`,
                )}
                value={key}
              />

              <Card>
                <CardHeader>
                  <CardTitle>{t("Koppla sajten på en minut", "Connect the site in a minute")}</CardTitle>
                  <CardDescription>
                    {t(
                      "För Next.js 14.2+ med App Router. Kopiera allt nu — nyckeln visas inte igen när du lämnar sidan.",
                      "For Next.js 14.2+ with App Router. Copy everything now — the key is not shown again once you leave the page.",
                    )}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-neutral-900">{t("1. Kör i kundsajtens rotkatalog", "1. Run in the client site's root directory")}</h3>
                    <CodeBlock
                      code={initCommand(maskKey(key))}
                      copyValue={initCommand(key)}
                      language="bash"
                      maxHeight={null}
                    />
                    <ul className="list-disc space-y-0.5 pl-5 text-sm text-neutral-500 marker:text-neutral-300">
                      {(t.lang === "en" ? INIT_STEPS_EN : INIT_STEPS).map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ul>
                    <p className="text-xs text-neutral-500">
                      {t("Nyckeln som argument sparas i terminalens historik. Vill du undvika det, kör", "A key passed as an argument is saved in the terminal history. To avoid that, run")}{" "}
                      <code className="font-mono">{initCommand()}</code> {t("utan nyckel så frågar kommandot efter den.", "without a key and the command will ask for it.")}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-neutral-900">{t("2. Lägg samma variabel hos webbhotellet", "2. Add the same variable at your host")}</h3>
                    <p className="text-sm text-neutral-500">
                      {t("Under miljövariabler hos Vercel, Netlify, Cloudflare, Render eller din egen server.", "Under environment variables at Vercel, Netlify, Cloudflare, Render or on your own server.")}
                    </p>
                    <CodeBlock
                      code={envSnippet({ apiKey: maskKey(key) }) + extraEnv}
                      copyValue={envSnippet({ apiKey: key }) + extraEnv}
                      filename={t("Miljövariabel", "Environment variable")}
                      language="env"
                      maxHeight={null}
                    />
                  </div>

                  <p className="text-sm text-neutral-500">
                    {t(
                      "Bygger du med en AI-assistent, eller använder du inte Next.js? Integrationssidan har en färdig prompt och en väg med deploy hooks.",
                      "Building with an AI assistant, or not using Next.js? The Integration page has a ready-made prompt and a route using deploy hooks.",
                    )}
                  </p>
                </CardContent>
              </Card>
            </>
          ) : (
            <Alert tone="info">
              {t(
                "API-nyckeln visas bara en gång, direkt när sajten skapas. Har du inte sparat den skapar du en ny under sajtens integration och tar bort standardnyckeln.",
                "The API key is only shown once, right when the site is created. If you did not save it, create a new one under the site's Integration page and delete the default key.",
              )}
            </Alert>
          )}

          <div className="flex flex-wrap gap-3">
            <ButtonLink href={integrationHref} icon={<ArrowRight />}>
              {t("Fortsätt till Integration", "Continue to Integration")}
            </ButtonLink>
            <ButtonLink href={`/admin/sites/${siteId}/installningar`} variant="secondary">
              {t("Gå till sajtens inställningar", "Go to site settings")}
            </ButtonLink>
          </div>
        </div>
      ) : (
        <Card>
          <CardContent>
            {errorMessage ? (
              <Alert
                tone="danger"
                className="mb-4"
                actions={
                  error && BILLING_ERRORS.has(error) ? (
                    <ButtonLink href="/admin/abonnemang" size="sm">
                      {error === "locked" ? t("Välj plan", "Choose a plan") : t("Byt plan", "Change plan")}
                    </ButtonLink>
                  ) : null
                }
              >
                {errorMessage}
              </Alert>
            ) : null}
            <AdminSiteForm action={createSite} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
