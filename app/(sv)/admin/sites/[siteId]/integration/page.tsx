import Link from "next/link";
import { webhookText } from "@/lib/webhook-text";
import { readReveal } from "@/lib/reveal-flash";
import { hashApiKey, maskApiKey } from "@/lib/api-keys";
import { ConsumeReveal } from "@/components/admin/ConsumeReveal";
import { notFound } from "next/navigation";
import { count, desc, eq, max } from "drizzle-orm";
import {
  BookOpen,
  Bot,
  ChartColumn,
  Circle,
  CircleCheck,
  Eye,
  Inbox,
  KeyRound,
  Plug,
  Server,
  Settings,
  Terminal,
  UserPlus,
  Webhook,
} from "lucide-react";
import { db } from "@/lib/db";
import { apiKeys, pages, quoteRequests, sites, trafficDaily } from "@/lib/db/schema";
import { requireSiteOwner } from "@/lib/guard";
import { appUrl } from "@/lib/app-url";
import { createApiKey, deleteApiKey, regenerateRevalidateSecret, updateSiteSettings } from "@/lib/actions/sites";
import { checkConnection } from "@/lib/actions/integration";
import { formatDate, formatDateTime, relativeTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import {
  aiPromptSnippet,
  aiPromptSnippetEn,
  ANALYTICS_FILES,
  ANALYTICS_INSTALL,
  analyticsLayoutSnippet,
  analyticsRouteSnippet,
  clientSnippet,
  configSnippet,
  DEPLOY_HOOK_HOSTS,
  envSnippet,
  healthCurlSnippet,
  initCommand,
  INIT_STEPS,
  INIT_STEPS_EN,
  localizeSnippet,
  isDefaultCmsUrl,
  legacyEnvSnippet,
  maskKeyForDisplay,
  NPM_SYNC,
  npmQuoteSnippet,
  npmImagesConfigSnippet,
  npmUsageSnippet,
  packageJsonSnippet,
  PREVIEW_FILES,
  PREVIEW_INSTALL,
  previewEditableSnippet,
  previewLayoutSnippet,
  previewNextConfigSnippet,
  previewRouteSnippet,
  QUOTE_ACTION_FILE,
  QUOTE_INSTALL,
  revalidateRouteSnippet,
  snippetApiUrl,
  SNIPPET_FILES,
  STRIP_TYPES_COMMAND,
  suggestedRevalidateUrl,
  syncScriptSnippet,
  TSX_INSTALL,
  usageSnippet,
} from "@/lib/integration-snippets";
import { REVALIDATE_URL_ERROR_MESSAGES } from "@/lib/webhook-url";
import { previewBaseUrl } from "@/lib/preview";
import { tx, type T, type UiText } from "@/lib/ui-lang";
import { getT } from "@/lib/ui-lang-server";
import { ConfirmButton } from "@/components/content/ConfirmButton";
import { CodeBlock } from "@/components/admin/CodeBlock";
import {
  Alert,
  Badge,
  ButtonLink,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  Input,
  PageHeader,
  SubmitButton,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
} from "@/components/ui";

const ERROR_MESSAGES: Record<string, UiText> = {
  missing: tx(
    "Sajten saknar namn — fyll i det under Inställningar och försök igen.",
    "The site has no name — add it under Settings and try again.",
  ),
  ...REVALIDATE_URL_ERROR_MESSAGES,
};

const linkClassName = "text-brand-700 underline-offset-2 hover:text-brand-800 hover:underline";

function StepTitle({ number, t, children }: { number: number; t: T; children: React.ReactNode }) {
  return (
    <CardTitle className="flex items-center gap-3">
      <span
        aria-hidden
        className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-400 text-sm font-semibold text-brand-950"
      >
        {number}
      </span>
      <span>
        <span className="sr-only">
          {t("Steg", "Step")} {number}:{" "}
        </span>
        {children}
      </span>
    </CardTitle>
  );
}

function IconTitle({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <CardTitle className="flex items-center gap-3">
      <span
        aria-hidden
        className="flex size-7 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-600 [&>svg]:size-4"
      >
        {icon}
      </span>
      <span>{children}</span>
    </CardTitle>
  );
}

function SubHeading({ file, children }: { file?: string; children: React.ReactNode }) {
  return (
    <h3 className="text-sm font-semibold text-neutral-900">
      {file ? <code className="font-mono">{file}</code> : null}
      {file && children ? " — " : null}
      {children}
    </h3>
  );
}

function Collapsible({
  id,
  summary,
  badge,
  defaultOpen,
  children,
}: {
  id: string;
  summary: React.ReactNode;
  badge?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details id={id} open={defaultOpen} className="group scroll-mt-6 rounded-xl border border-neutral-200 bg-white">
      <summary className="flex cursor-pointer select-none flex-wrap items-center gap-x-3 gap-y-1 px-5 py-4 text-sm font-medium text-neutral-800 hover:text-neutral-950">
        <span>{summary}</span>
        {badge}
      </summary>
      <div className="space-y-6 border-t border-neutral-200 px-5 py-5">{children}</div>
    </details>
  );
}

function WebhookStatus({
  status,
  at,
  error,
  hasUrl,
  t,
}: {
  t: T;
  status: string | null;
  at: Date | null;
  error: string | null;
  hasUrl: boolean;
}) {
  const when = at ? (
    <span className="text-neutral-500" title={formatDateTime(at, t.lang)}>
      {relativeTime(at, undefined, t.lang)}
    </span>
  ) : null;

  return (
    <div className="rounded-lg border border-neutral-200 px-4 py-3 text-sm">
      <p className="text-xs font-medium text-neutral-500">{t("Senaste webhook-anrop", "Latest webhook call")}</p>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        {status === "ok" ? (
          <Badge tone="success" dot>
            {t("Fungerar", "Working")}
          </Badge>
        ) : status === "failed" ? (
          <Badge tone="danger" dot>
            {t("Misslyckades", "Failed")}
          </Badge>
        ) : (
          <Badge tone="neutral">{hasUrl ? t("Inget anrop ännu", "No calls yet") : t("Ingen adress", "No address")}</Badge>
        )}
        {when}
      </div>
      {status === "failed" && error ? <p className="mt-2 break-words text-red-700">{webhookText(error, t)}</p> : null}
      {status === "failed" ? (
        <p className="mt-1 text-xs text-neutral-500">
          {t(
            "Kontrollera att adressen stämmer, att sajten är deployad med revalidate-routen och att",
            "Check that the address is correct, that the site is deployed with the revalidate route and that",
          )}{" "}
          <code className="font-mono">{"CMS_API_KEY"}</code>{" "}
          {t("finns hos webbhotellet. Testa sedan igen i steg 3.", "is set at your host. Then test again in step 3.")}
        </p>
      ) : status === null && hasUrl ? (
        <p className="mt-1 text-xs text-neutral-500">
          {t(
            "Skickas när kunden sparar något, eller när du trycker på Testa anslutningen.",
            "Sent when the customer saves something, or when you press Test connection.",
          )}
        </p>
      ) : null}
    </div>
  );
}

export default async function IntegrationPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string }>;
  searchParams: Promise<{
    error?: string;
    success?: string;
    deleted?: string;
    check?: string;
    detail?: string;
  }>;
}) {
  const { siteId } = await params;
  await requireSiteOwner(siteId);
  const { error, success, deleted, check, detail } = await searchParams;
  // Nya hemligheter kommer från den krypterade engångscookien — aldrig från URL:en.
  const reveal = await readReveal(`site:${siteId}`);
  const newSecret = reveal?.revalidateSecret;
  const newKey = reveal?.apiKey;
  const newKeyName = reveal?.apiKeyName;
  const newKeyHash = newKey ? hashApiKey(newKey) : null;

  const [site] = await db.select().from(sites).where(eq(sites.id, siteId)).limit(1);
  if (!site) notFound();
  const t = await getT();
  const docs = (sv: string, en: string) => (t.lang === "en" ? `/en/docs${en}` : `/docs${sv}`);
  const code = (snippet: string) => localizeSnippet(snippet, t.lang);

  const [keys, [pageCount], cmsUrl, [traffic], [quotes]] = await Promise.all([
    db.select().from(apiKeys).where(eq(apiKeys.siteId, siteId)).orderBy(desc(apiKeys.createdAt)),
    db.select({ n: count() }).from(pages).where(eq(pages.siteId, siteId)),
    appUrl(),
    // Senaste dag med sidvisningar — visar om pixeln är på plats.
    db.select({ lastDay: max(trafficDaily.day) }).from(trafficDaily).where(eq(trafficDaily.siteId, siteId)),
    db
      .select({ n: count(), last: max(quoteRequests.createdAt) })
      .from(quoteRequests)
      .where(eq(quoteRequests.siteId, siteId)),
  ]);
  const lastTrafficDay = traffic?.lastDay ?? null;
  const quoteCount = Number(quotes?.n ?? 0);
  const lastQuoteAt = quotes?.last ?? null;

  // Körs panelen på en annan adress än sitecms.se (t.ex. lokalt) behöver
  // kundsajten även CMS_API_URL.
  const apiUrl = snippetApiUrl(cmsUrl);
  const customApiUrl = !isDefaultCmsUrl(cmsUrl);
  const ctx = { apiUrl, site: site.slug, domain: site.domain };
  const extraEnv = customApiUrl ? `\nCMS_API_URL=${apiUrl}` : "";
  // Nyckeln visas maskerad i kodrutorna; kopiera-knappen kopierar det riktiga värdet.
  const shownKey = newKey ? maskKeyForDisplay(newKey) : undefined;
  const env = localizeSnippet(envSnippet({ apiKey: shownKey }), t.lang) + extraEnv;
  const envCopy = localizeSnippet(envSnippet({ apiKey: newKey }), t.lang) + extraEnv;
  const legacyEnv = localizeSnippet(legacyEnvSnippet({ ...ctx, apiKey: newKey, revalidateSecret: newSecret }), t.lang);

  const hasKey = keys.length > 0;
  const hasRevalidateUrl = Boolean(site.revalidateUrl);
  const hasSync = Boolean(site.lastSchemaSyncAt);
  // Senaste riktiga webhook-anropet säger mest; annars senaste test.
  const connectionOk = (site.lastWebhookStatus ?? site.lastConnectionStatus) === "ok";
  const pageTotal = Number(pageCount?.n ?? 0);

  const checklist = [
    { done: hasKey, label: t("API-nyckel", "API key"), href: "#nycklar" },
    { done: hasRevalidateUrl, label: t("Revalidate-URL", "Revalidate URL"), href: "#revalidate" },
    { done: hasSync, label: t("Schema synkat från sajten", "Schema synced from the site"), href: "#koppla" },
    { done: connectionOk, label: t("Anslutningen testad", "Connection tested"), href: "#testa" },
  ];
  const doneCount = checklist.filter((c) => c.done).length;

  const errorMessage = error ? t(ERROR_MESSAGES[error] ?? tx("Något gick fel. Försök igen.", "Something went wrong. Try again.")) : null;
  // Fel från formuläret för revalidate-URL visas i steg 2, övriga vid nycklarna.
  const revalidateErrorMessage = error?.startsWith("revalidate-url") ? errorMessage : null;
  const keysErrorMessage = revalidateErrorMessage ? null : errorMessage;
  const membersHref = `/admin/sites/${siteId}/medlemmar`;
  const suggestedUrl = suggestedRevalidateUrl(site.domain);
  const previewAddress = previewBaseUrl(site);

  return (
    <div className="max-w-3xl">
      {reveal ? <ConsumeReveal /> : null}
      <PageHeader
        title="Integration"
        description={t(
          `Koppla ${site.name} till sitecms: ett kommando, en miljövariabel, test av anslutningen och inbjudan till kunden.`,
          `Connect ${site.name} to sitecms: one command, one environment variable, a connection test and an invitation to the customer.`,
        )}
        actions={
          <ButtonLink href={docs("", "")} variant="secondary" icon={<BookOpen />}>
            {t("Utvecklardokumentation", "Developer documentation")}
          </ButtonLink>
        }
      />

      <div className="space-y-6">
        {/* Översikt */}
        <Card>
          <CardHeader>
            <CardTitle>
              {doneCount === checklist.length
                ? t("Sajten är kopplad", "The site is connected")
                : t(`${doneCount} av ${checklist.length} klara`, `${doneCount} of ${checklist.length} done`)}
            </CardTitle>
            <CardDescription>
              {t(
                "Allt kan göras av utvecklaren själv — ingen på sitecms behöver göra något.",
                "The developer can do everything alone — nobody at sitecms needs to do anything.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-2 sm:grid-cols-2">
              {checklist.map((item) => (
                <li key={item.label}>
                  <a
                    href={item.href}
                    className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-neutral-700 transition-colors duration-150 hover:bg-neutral-50"
                  >
                    {item.done ? (
                      <CircleCheck aria-hidden className="size-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Circle aria-hidden className="size-4 shrink-0 text-neutral-300" />
                    )}
                    <span className={cn(item.done && "text-neutral-900")}>{item.label}</span>
                    <span className="sr-only">{item.done ? t("(klart)", "(done)") : t("(inte klart)", "(not done)")}</span>
                  </a>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        {/* Steg 1 — Koppla sajten */}
        <Card id="koppla" className="scroll-mt-6">
          <CardHeader>
            <StepTitle number={1} t={t}>
              {t("Koppla sajten", "Connect the site")}
            </StepTitle>
            <CardDescription>
              {t(
                "För Next.js 14.2+ med App Router. Kör kommandot i kundsajtens rotkatalog — det sätter upp allt som behövs.",
                "For Next.js 14.2+ with App Router. Run the command in the root directory of the customer's site — it sets up everything needed.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3">
              {newKey ? (
                <Alert tone="warning" title={t(`Nyckeln "${newKeyName ?? ""}" är ifylld`, `The key "${newKeyName ?? ""}" is filled in`)}>
                  {t(
                    "Kommandot och miljövariabeln nedan innehåller nyckeln (maskerad här, men kopiera-knappen kopierar den riktiga). Kopiera dem nu — nyckeln visas inte igen när du lämnar sidan.",
                    "The command and environment variable below contain the key (masked here, but the copy button copies the real one). Copy them now — the key won't be shown again once you leave the page.",
                  )}
                </Alert>
              ) : null}
              <CodeBlock
                code={initCommand(shownKey)}
                copyValue={initCommand(newKey)}
                language="bash"
                maxHeight={null}
              />
              {newKey ? (
                <p className="text-sm text-neutral-500">
                  {t(
                    "Nyckeln som argument sparas i terminalens historik. Vill du undvika det, kör",
                    "A key passed as an argument is saved in your terminal history. To avoid that, run",
                  )}{" "}
                  <code className="font-mono">{initCommand()}</code>{" "}
                  {t("utan nyckel så frågar kommandot efter den.", "without a key and the command will ask for it.")}
                </p>
              ) : (
                <p className="text-sm text-neutral-500">
                  {t(
                    "Lägg API-nyckeln efter kommandot, eller låt det fråga efter den. Har du inte nyckeln kvar:",
                    "Add the API key after the command, or let it ask for it. If you no longer have the key,",
                  )}{" "}
                  <a href="#nycklar" className={linkClassName}>
                    {t("skapa en ny", "create a new one")}
                  </a>{" "}
                  {t("så fylls den i här.", "and it will be filled in here.")}
                </p>
              )}
              <div className="rounded-lg border border-neutral-200 bg-neutral-50/60 px-4 py-3 text-sm text-neutral-700">
                <p className="font-medium text-neutral-800">{t("Kommandot", "The command")}</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-5 marker:text-neutral-400">
                  {(t.lang === "en" ? INIT_STEPS_EN : INIT_STEPS).map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
              </div>
            </div>

            <section aria-labelledby="webbhotell" className="space-y-3 border-t border-neutral-100 pt-6">
              <div className="flex items-center gap-2">
                <Server aria-hidden className="size-4 text-neutral-500" />
                <h3 id="webbhotell" className="text-sm font-semibold text-neutral-900">
                  {t("Lägg", "Add")} <code className="font-mono">{"CMS_API_KEY"}</code> {t("hos ditt webbhotell", "at your host")}
                </h3>
              </div>
              <p className="text-sm text-neutral-500">
                {t("Samma värde som i", "The same value as in")} <code className="font-mono">{SNIPPET_FILES.env}</code>
                {t(
                  ", under miljövariabler hos webbhotellet — Vercel, Netlify, Cloudflare, Render eller din egen server. Det är den enda variabeln sajten behöver.",
                  ", under environment variables at your host — Vercel, Netlify, Cloudflare, Render or your own server. It is the only variable the site needs.",
                )}
                {customApiUrl ? (
                  <>
                    {" "}
                    {t("Den här installationen av sitecms körs på", "This sitecms installation runs at")}{" "}
                    <code className="font-mono">{apiUrl}</code>
                    {t(", så lägg även till", ", so also add")} <code className="font-mono">{"CMS_API_URL"}</code>.
                  </>
                ) : null}
              </p>
              <CodeBlock code={env} copyValue={envCopy} filename={t("Miljövariabel", "Environment variable")} language="env" maxHeight={null} />
            </section>

            <section aria-labelledby="anvand" className="space-y-3 border-t border-neutral-100 pt-6">
              <h3 id="anvand" className="text-sm font-semibold text-neutral-900">
                {t("Använd innehållet och deploya", "Use the content and deploy")}
              </h3>
              <p className="text-sm text-neutral-500">
                {t("Deklarera fälten i", "Declare the fields in")} <code className="font-mono">{SNIPPET_FILES.config}</code> (
                <Link href={docs("#schema", "#config")} className={linkClassName}>
                  {t("om formatet", "about the format")}
                </Link>
                {t(
                  ") och hämta dem i serverkomponenter. Vid nästa build synkas fälten till panelen, och revalidate-URL:en i steg 2 fylls i automatiskt om den saknas.",
                  ") and read them in server components. At the next build the fields are synced to the panel, and the revalidate URL in step 2 is filled in automatically if missing.",
                )}
              </p>
              <CodeBlock code={code(npmUsageSnippet())} filename="app/page.tsx" language="tsx" />
              <p className="text-sm text-neutral-500">
                <code className="font-mono">{"next/image"}</code> {t("visar bara bilder från värdar i", "only shows images from hosts in")}{" "}
                <code className="font-mono">{"images.remotePatterns"}</code>
                {t(
                  ". Bilder som kunden laddar upp ligger på Vercel Blob; utan raden nedan svarar",
                  ". Images the customer uploads are stored on Vercel Blob; without the line below,",
                )}{" "}
                <code className="font-mono">{"/_next/image"}</code>{" "}
                {t("med 400 och bilden syns inte. Alternativet är", "responds with 400 and the image doesn't show. The alternative is")}{" "}
                <code className="font-mono">{"<img>"}</code>.
              </p>
              <CodeBlock code={code(npmImagesConfigSnippet())} filename="next.config.ts" language="ts" maxHeight={null} />
            </section>

            <aside
              aria-labelledby="inte-nextjs"
              className="rounded-lg border border-neutral-200 bg-neutral-50/60 px-4 py-4 text-sm text-neutral-700"
            >
              <h3 id="inte-nextjs" className="font-semibold text-neutral-900">
                {t("Inte Next.js?", "Not Next.js?")}
              </h3>
              <p className="mt-1.5">
                {t("Det finns ett paket per ramverk, med ett eget kommando:", "There is one package per framework, each with its own command:")}{" "}
                <code className="font-mono">{"npx sitecms-astro init"}</code> {t("för Astro,", "for Astro,")}{" "}
                <code className="font-mono">{"npx sitecms-nuxt init"}</code> {t("för Nuxt,", "for Nuxt,")}{" "}
                <code className="font-mono">{"npx sitecms-sveltekit init"}</code> {t("för SvelteKit och", "for SvelteKit and")}{" "}
                <code className="font-mono">{"npx sitecms-js init"}</code> {t("för ren JavaScript eller andra ramverk (se", "for plain JavaScript or other frameworks (see")}{" "}
                <Link href={docs("#ramverk", "#packages")} className={linkClassName}>
                  {t("ramverk i dokumentationen", "frameworks in the documentation")}
                </Link>
                {t("). Utan paket hämtar du innehållet från REST-API:t med", "). Without a package, you fetch the content from the REST API with")}{" "}
                <code className="font-mono">{"x-api-key"}</code> ({t("se", "see")}{" "}
                <Link href={docs("#api", "#rest-api")} className={linkClassName}>
                  {t("API-referensen", "the API reference")}
                </Link>
                {t(
                  "). Bygger webbhotellet sajten statiskt, klistra in webbhotellets deploy hook som revalidate-URL i steg 2. Då byggs sajten om automatiskt varje gång kunden sparar eller publicerar —",
                  "). If your host builds the site statically, paste the host's deploy hook as the revalidate URL in step 2. The site is then rebuilt automatically every time the customer saves or publishes —",
                )}{" "}
                {DEPLOY_HOOK_HOSTS.map((h) => h.name).join(", ").replace(/, ([^,]*)$/, t(" och $1", " and $1"))}{" "}
                {t("har det, liksom de flesta andra.", "offer one, as do most others.")}{" "}
                <Link href={docs("#deploy-hooks", "#revalidation")} className={linkClassName}>
                  {t("Så gör du", "How to do it")}
                </Link>
                .
              </p>
            </aside>
          </CardContent>
        </Card>

        {/* AI-assistent */}
        <Card id="ai" className="scroll-mt-6">
          <CardHeader>
            <IconTitle icon={<Bot />}>{t("Prompt till din AI-assistent", "Prompt for your AI assistant")}</IconTitle>
            <CardDescription>
              {t(
                "Bygger du sajten med ChatGPT, Cursor eller Claude? Klistra in det här först, så väljer assistenten rätt paket för sajtens ramverk (sitecms-next, sitecms-astro, sitecms-nuxt, sitecms-sveltekit eller sitecms-js) i stället för att skriva egen kod som kräver en ny deploy för varje ändring. Prompten innehåller ingen nyckel.",
                "Building the site with ChatGPT, Cursor or Claude? Paste this first, and the assistant picks the right package for the site's framework (sitecms-next, sitecms-astro, sitecms-nuxt, sitecms-sveltekit or sitecms-js) instead of writing its own code that needs a new deploy for every change. The prompt contains no key.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <CodeBlock code={t.lang === "en" ? aiPromptSnippetEn() : aiPromptSnippet()} filename="Prompt" language="text" />
            <p className="text-sm text-neutral-500">
              {t("Hela integrationen i maskinläsbar form finns på", "The whole integration in machine-readable form (in Swedish) is at")}{" "}
              <a href="/llms.txt" className={linkClassName}>
                {"/llms.txt"}
              </a>
              .
            </p>
          </CardContent>
        </Card>

        {/* API-nycklar */}
        <Card id="nycklar" className="scroll-mt-6">
          <CardHeader>
            <IconTitle icon={<KeyRound />}>{t("API-nycklar", "API keys")}</IconTitle>
            <CardDescription>
              {t(
                "Nyckeln avgör vilken sajt innehållet hämtas från och används för att verifiera webhooken. Den visas i klartext bara precis när den skapats — skapa en ny om du tappat bort den och ta bort den gamla.",
                "The key decides which site the content is fetched from and is used to verify the webhook. It is shown in plain text only right after it is created — if you lose it, create a new one and delete the old one.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {keysErrorMessage ? <Alert tone="danger">{keysErrorMessage}</Alert> : null}
            {deleted === "1" ? <Alert tone="success">{t("API-nyckeln togs bort.", "The API key was deleted.")}</Alert> : null}
            {newKey ? (
              <Alert tone="warning" title={t(`Nyckeln "${newKeyName ?? ""}" skapades`, `The key "${newKeyName ?? ""}" was created`)}>
                {t("Den är ifylld i kommandot i", "It is filled in in the command in")}{" "}
                <a href="#koppla" className="font-medium underline underline-offset-2">
                  {t("steg 1", "step 1")}
                </a>
                {t(". Kopiera den nu — den visas inte igen.", ". Copy it now — it won't be shown again.")}
              </Alert>
            ) : null}

            {keys.length === 0 ? (
              <p className="rounded-lg border border-dashed border-neutral-300 px-4 py-3 text-sm text-neutral-500">
                {t("Inga API-nycklar ännu. Skapa en nedan.", "No API keys yet. Create one below.")}
              </p>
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
                        <code className="font-mono text-xs text-neutral-700">
                          {newKey && newKeyHash === k.keyHash ? newKey : maskApiKey(k.keyHint)}
                        </code>
                      </Td>
                      <Td className="whitespace-nowrap text-neutral-500" title={formatDateTime(k.createdAt, t.lang)}>
                        {relativeTime(k.createdAt, undefined, t.lang)}
                      </Td>
                      <Td className="text-right">
                        <form action={deleteApiKey.bind(null, siteId, k.id)}>
                          <input type="hidden" name="returnTo" value="integration" />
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
              <input type="hidden" name="returnTo" value="integration" />
              <Field htmlFor="keyName" label={t("Namn på ny nyckel", "Name of the new key")} className="min-w-[200px] flex-1">
                <Input id="keyName" name="name" type="text" required placeholder={t("T.ex. Produktion", "E.g. Production")} />
              </Field>
              <SubmitButton variant="secondary" pendingText={t("Skapar…", "Creating…")}>
                {t("+ Skapa nyckel", "+ Create key")}
              </SubmitButton>
            </form>
          </CardContent>
        </Card>

        {/* Steg 2 — Revalidate-URL */}
        <Card id="revalidate" className="scroll-mt-6">
          <CardHeader>
            <StepTitle number={2} t={t}>
              {t("Revalidate-URL", "Revalidate URL")}
            </StepTitle>
            <CardDescription>
              {t(
                "När kunden sparar skickar sitecms en signerad webhook hit, så att sajten visar ändringen inom några sekunder — utan ny deploy. Sajter med domän får adressen automatiskt, och första synken från en publik https-adress fyller i den om den saknas.",
                "When the customer saves, sitecms sends a signed webhook here, so the site shows the change within seconds — without a new deploy. Sites with a domain get the address automatically, and the first sync from a public https address fills it in if missing.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {revalidateErrorMessage ? <Alert tone="danger">{revalidateErrorMessage}</Alert> : null}
            {success === "1" ? <Alert tone="success">{t("Revalidate-URL:en har sparats.", "The revalidate URL has been saved.")}</Alert> : null}

            <form action={updateSiteSettings.bind(null, siteId)} className="flex flex-wrap items-end gap-3">
              <input type="hidden" name="returnTo" value="integration" />
              <input type="hidden" name="name" value={site.name} />
              <input type="hidden" name="domain" value={site.domain ?? ""} />
              <Field
                htmlFor="revalidateUrl"
                label={t("Revalidate-URL", "Revalidate URL")}
                hint={t(
                  `Med sitecms-next, sitecms-astro, sitecms-nuxt och sitecms-sveltekit blir den ${suggestedUrl}. Statiskt byggd sajt? Klistra in webbhotellets deploy hook.`,
                  `With sitecms-next, sitecms-astro, sitecms-nuxt and sitecms-sveltekit it will be ${suggestedUrl}. Statically built site? Paste your host's deploy hook.`,
                )}
                className="min-w-[260px] flex-1"
              >
                <Input
                  id="revalidateUrl"
                  name="revalidateUrl"
                  type="url"
                  defaultValue={site.revalidateUrl ?? ""}
                  placeholder={suggestedUrl}
                  className="font-mono"
                  aria-describedby="revalidateUrl-hint"
                />
              </Field>
              <SubmitButton variant="secondary" pendingText={t("Sparar…", "Saving…")}>
                {t("Spara revalidate-URL", "Save revalidate URL")}
              </SubmitButton>
            </form>

            <WebhookStatus
              status={site.lastWebhookStatus}
              at={site.lastWebhookAt}
              error={site.lastWebhookError}
              hasUrl={hasRevalidateUrl}
              t={t}
            />

            <div id="deploy-hook" className="flex gap-3 rounded-lg border border-neutral-200 px-4 py-3 text-sm">
              <Webhook aria-hidden className="mt-0.5 size-4 shrink-0 text-neutral-500" />
              <p className="text-neutral-600">
                <span className="font-medium text-neutral-800">{t("Deploy hook i stället:", "Deploy hook instead:")}</span>{" "}
                {t("en build hook-URL från webbhotellet", "a build hook URL from your host")} ({DEPLOY_HOOK_HOSTS.map((h) => h.name).join(", ")}{" "}
                {t(
                  "m.fl.) tar emot samma anrop och bygger om sajten när kunden sparar. Det tar någon minut i stället för några sekunder, men fungerar med alla ramverk och helt statiska sajter.",
                  "and others) receives the same call and rebuilds the site when the customer saves. It takes a minute or so instead of a few seconds, but works with all frameworks and fully static sites.",
                )}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Steg 3 — Testa */}
        <Card id="testa" className="scroll-mt-6">
          <CardHeader>
            <StepTitle number={3} t={t}>
              {t("Testa anslutningen", "Test the connection")}
            </StepTitle>
            <CardDescription>
              {t(
                "Skickar samma signerade anrop som när kunden sparar och förväntar sig ett 2xx-svar från revalidate-URL:en.",
                "Sends the same signed request as when the customer saves and expects a 2xx response from the revalidate URL.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {check === "ok" ? (
              <Alert tone="success" title={t("Anslutningen fungerar", "The connection works")}>
                {detail}
              </Alert>
            ) : check === "failed" ? (
              <Alert tone="danger" title={t("Anslutningen misslyckades", "The connection failed")}>
                {detail}
              </Alert>
            ) : null}

            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-lg border border-neutral-200 px-4 py-3">
                <dt className="text-xs font-medium text-neutral-500">{t("Senaste test", "Latest test")}</dt>
                <dd className="mt-1 flex flex-wrap items-center gap-2">
                  {site.lastConnectionStatus === "ok" ? (
                    <Badge tone="success" dot>
                      {t("Fungerar", "Working")}
                    </Badge>
                  ) : site.lastConnectionStatus === "failed" ? (
                    <Badge tone="danger" dot>
                      {t("Misslyckades", "Failed")}
                    </Badge>
                  ) : (
                    <Badge tone="neutral">{t("Inte testad", "Not tested")}</Badge>
                  )}
                  {site.lastConnectionCheckedAt ? (
                    <span className="text-neutral-500" title={formatDateTime(site.lastConnectionCheckedAt, t.lang)}>
                      {relativeTime(site.lastConnectionCheckedAt, undefined, t.lang)}
                    </span>
                  ) : null}
                </dd>
              </div>
              <div className="rounded-lg border border-neutral-200 px-4 py-3">
                <dt className="text-xs font-medium text-neutral-500">{t("Schema", "Schema")}</dt>
                <dd className="mt-1 text-neutral-800">
                  {site.lastSchemaSyncAt ? (
                    <span title={formatDateTime(site.lastSchemaSyncAt, t.lang)}>
                      {t("Senaste schema-sync:", "Latest schema sync:")} {relativeTime(site.lastSchemaSyncAt, undefined, t.lang)}
                    </span>
                  ) : (
                    <span>
                      {t("Ingen sync ännu — kör", "No sync yet — run")} <code className="font-mono text-xs">{NPM_SYNC}</code>
                    </span>
                  )}
                  <span className="block text-xs text-neutral-500">
                    {pageTotal} {pageTotal === 1 ? t("sida i CMS:et", "page in the CMS") : t("sidor i CMS:et", "pages in the CMS")}
                  </span>
                </dd>
              </div>
            </dl>

            {site.revalidateUrl ? (
              <p className="text-sm text-neutral-500">
                {t("Testar", "Testing")} <code className="break-all font-mono text-xs">{site.revalidateUrl}</code>
              </p>
            ) : (
              <Alert tone="info">
                {t("Ange en revalidate-URL i", "Enter a revalidate URL in")}{" "}
                <a href="#revalidate" className="font-medium underline underline-offset-2">
                  {t("steg 2", "step 2")}
                </a>{" "}
                {t("innan du testar.", "before testing.")}
              </Alert>
            )}

            <form action={checkConnection.bind(null, siteId)}>
              <SubmitButton icon={<Plug />} pendingText={t("Testar…", "Testing…")}>
                {t("Testa anslutningen", "Test connection")}
              </SubmitButton>
            </form>

            <div className="space-y-2 border-t border-neutral-100 pt-4">
              <p className="text-sm text-neutral-500">
                {t(
                  "Kontrollera nyckeln från terminalen — svarar med sajtens namn, antal sidor och webhook-status:",
                  "Check the key from your terminal — it responds with the site name, page count and webhook status:",
                )}
              </p>
              <CodeBlock code={healthCurlSnippet(ctx)} language="bash" maxHeight={null} />
            </div>
          </CardContent>
        </Card>

        {/* Steg 4 — Bjud in */}
        <Card id="bjud-in" className="scroll-mt-6">
          <CardHeader>
            <StepTitle number={4} t={t}>
              {t("Bjud in kunden", "Invite the customer")}
            </StepTitle>
            <CardDescription>
              {t(
                "Kunden får ett mejl, väljer ett lösenord och kan sedan redigera texter, bilder och inlägg — men inte nycklar, struktur eller inställningar.",
                "The customer gets an email, chooses a password and can then edit text, images and posts — but not keys, structure or settings.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <ButtonLink href={membersHref} icon={<UserPlus />}>
              {t("Bjud in kunden", "Invite the customer")}
            </ButtonLink>
            <ButtonLink href={docs("", "")} variant="ghost" icon={<BookOpen />}>
              {t("Läs hela dokumentationen", "Read the full documentation")}
            </ButtonLink>
          </CardContent>
        </Card>

        {/* Live-förhandsgranskning (valfritt) */}
        <Card id="forhandsgranskning" className="scroll-mt-6">
          <CardHeader>
            <IconTitle icon={<Eye />}>{t("Live-förhandsgranskning", "Live preview")}</IconTitle>
            <CardDescription>
              {t(
                "Valfritt, från sitecms-next 0.4: kunden ser sajten bredvid fälten och den uppdateras medan hen skriver — innan något sparas. Klick på en rubrik eller bild i sajten öppnar rätt fält.",
                "Optional, from sitecms-next 0.4: the customer sees the site next to the fields and it updates as they type — before anything is saved. Clicking a heading or image on the site opens the right field.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-neutral-200 px-4 py-3 text-sm">
              <div className="min-w-0">
                <p className="text-xs font-medium text-neutral-500">{t("Panelen öppnar", "The panel opens")}</p>
                {previewAddress ? (
                  <code className="break-all font-mono text-xs text-neutral-800">{previewAddress}</code>
                ) : (
                  <span className="text-neutral-700">
                    {t("Ingen adress ännu — ange domän eller adress för förhandsgranskning.", "No address yet — enter a domain or preview address.")}
                  </span>
                )}
              </div>
              <ButtonLink href={`/admin/sites/${siteId}/installningar#previewUrl`} variant="ghost" size="sm" icon={<Settings />}>
                {t("Ändra adress", "Change address")}
              </ButtonLink>
            </div>

            <div className="space-y-2">
              <SubHeading>{t("Uppgradera paketet", "Upgrade the package")}</SubHeading>
              <CodeBlock code={PREVIEW_INSTALL} language="bash" maxHeight={null} />
            </div>
            <div className="space-y-2">
              <SubHeading file={PREVIEW_FILES.route}>{t("routen som panelen öppnar", "the route the panel opens")}</SubHeading>
              <CodeBlock code={previewRouteSnippet()} filename={PREVIEW_FILES.route} language="ts" maxHeight={null} />
            </div>
            <div className="space-y-2">
              <SubHeading file={PREVIEW_FILES.layout}>{t("sist i body", "last in body")}</SubHeading>
              <CodeBlock code={code(previewLayoutSnippet())} filename={PREVIEW_FILES.layout} language="tsx" maxHeight={null} />
            </div>
            <div className="space-y-2">
              <SubHeading>{t("Markera klickbara element med editable()", "Mark clickable elements with editable()")}</SubHeading>
              <p className="text-sm text-neutral-500">
                {t("Samma sida och nyckel som i", "The same page and key as in")} <code className="font-mono">{SNIPPET_FILES.config}</code>
                {t(". Sätt det på elementet som innehåller texten, eller på bilden.", ". Put it on the element that contains the text, or on the image.")}
              </p>
              <CodeBlock code={code(previewEditableSnippet())} filename="app/page.tsx" language="tsx" />
            </div>
            <div className="space-y-2">
              <SubHeading file={PREVIEW_FILES.nextConfig}>{t("tillåt att panelen bäddar in sajten", "allow the panel to embed the site")}</SubHeading>
              <p className="text-sm text-neutral-500">
                {t("Ta bort", "Remove")} <code className="font-mono">{"X-Frame-Options"}</code>{" "}
                {t("om sajten sätter den — CSP:n ersätter den.", "if the site sets it — the CSP replaces it.")}
                {customApiUrl ? (
                  <>
                    {" "}
                    {t("Panelen körs på", "The panel runs at")} <code className="font-mono">{apiUrl}</code>
                    {t(": skicka med den,", ": pass it in,")}{" "}
                    <code className="font-mono">{"previewFrameHeaders([\""}{apiUrl}{"\"])"}</code>.
                  </>
                ) : null}
              </p>
              <CodeBlock code={code(previewNextConfigSnippet())} filename={PREVIEW_FILES.nextConfig} language="ts" maxHeight={null} />
            </div>
            <p className="text-sm text-neutral-500">
              {t("Deploya och öppna en sida under Sidor →", "Deploy and open a page under Pages →")}{" "}
              <strong className="font-medium text-neutral-700">{t("Förhandsgranska", "Preview")}</strong>.{" "}
              <Link href={docs("#forhandsgranskning", "#live-preview")} className={linkClassName}>
                {t("Mer om förhandsgranskningen och felsökning", "More about the preview and troubleshooting")}
              </Link>
            </p>
          </CardContent>
        </Card>

        {/* Trafik (valfritt) */}
        <Card id="trafik" className="scroll-mt-6">
          <CardHeader>
            <IconTitle icon={<ChartColumn />}>{t("Trafik", "Traffic")}</IconTitle>
            <CardDescription>
              {t(
                "Valfritt, från sitecms-next 0.6: besökare, sidor, källor, länder och enheter under SEO & Trafik och på översikten. Cookiefri — inget cookie-meddelande behövs, och API-nyckeln når aldrig webbläsaren.",
                "Optional, from sitecms-next 0.6: visitors, pages, sources, countries and devices under SEO & Traffic and on the overview. Cookie-free — no cookie notice is needed, and the API key never reaches the browser.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-neutral-200 px-4 py-3 text-sm">
              <div className="min-w-0">
                <p className="text-xs font-medium text-neutral-500">{t("Senaste sidvisning", "Latest page view")}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {lastTrafficDay ? (
                    <>
                      <Badge tone="success" dot>
                        {t("Tar emot trafik", "Receiving traffic")}
                      </Badge>
                      <span className="text-neutral-500">{formatDate(lastTrafficDay, t.lang)}</span>
                    </>
                  ) : (
                    <Badge tone="neutral">{t("Inga sidvisningar ännu", "No page views yet")}</Badge>
                  )}
                </div>
              </div>
              <ButtonLink href={`/admin/sites/${siteId}/seo`} variant="ghost" size="sm" icon={<ChartColumn />}>
                {t("SEO & Trafik", "SEO & Traffic")}
              </ButtonLink>
            </div>

            <div className="space-y-2">
              <SubHeading>{t("Uppgradera paketet", "Upgrade the package")}</SubHeading>
              <p className="text-sm text-neutral-500">
                {t("Eller kör", "Or run")} <code className="font-mono">{initCommand()}</code>{" "}
                {t(
                  "igen — det skapar routen nedan om den saknas och skriver inte över befintliga filer.",
                  "again — it creates the route below if missing and doesn't overwrite existing files.",
                )}
              </p>
              <CodeBlock code={ANALYTICS_INSTALL} language="bash" maxHeight={null} />
            </div>
            <div className="space-y-2">
              <SubHeading file={ANALYTICS_FILES.route}>{t("tar emot sidvisningarna", "receives the page views")}</SubHeading>
              <CodeBlock
                code={analyticsRouteSnippet()}
                filename={ANALYTICS_FILES.route}
                language="ts"
                maxHeight={null}
              />
            </div>
            <div className="space-y-2">
              <SubHeading file={ANALYTICS_FILES.layout}>{t("sist i body", "last in body")}</SubHeading>
              <p className="text-sm text-neutral-500">
                {t(
                  "Kommandot rör inte layouten, så lägg in komponenten själv. Använder sajten redan",
                  "The command doesn't touch the layout, so add the component yourself. If the site already uses",
                )}{" "}
                <code className="font-mono">{"<SitecmsPreview />"}</code> {t("läggs den bredvid.", "put it next to that.")}
              </p>
              <CodeBlock
                code={code(analyticsLayoutSnippet())}
                filename={ANALYTICS_FILES.layout}
                language="tsx"
                maxHeight={null}
              />
            </div>
            <p className="text-sm text-neutral-500">
              {t(
                "Deploya och öppna sajten i en vanlig webbläsare — besök från localhost, förhandsgranskningen och robotar räknas inte.",
                "Deploy and open the site in a normal browser — visits from localhost, the preview and bots are not counted.",
              )}{" "}
              <Link href={docs("#trafik", "#analytics")} className={linkClassName}>
                {t("Vad som mäts och vad som aldrig lagras", "What is measured and what is never stored")}
              </Link>
            </p>
          </CardContent>
        </Card>

        {/* Offertförfrågningar (valfritt) */}
        <Card id="offert" className="scroll-mt-6">
          <CardHeader>
            <IconTitle icon={<Inbox />}>{t("Offertförfrågningar", "Quote requests")}</IconTitle>
            <CardDescription>
              {t(
                "Valfritt, från sitecms-next 0.5: sajtens offert- eller kontaktformulär skickar till sitecms. Förfrågningarna hamnar under Förfrågningar, företaget får mejl och kunden ett kvitto. Bilder och pdf:er följer med.",
                "Optional, from sitecms-next 0.5: the site's quote or contact form sends to sitecms. Requests end up under Quote requests, the business gets an email and the customer a receipt. Images and PDFs are included.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-neutral-200 px-4 py-3 text-sm">
                <p className="text-xs font-medium text-neutral-500">{t("Mejl till företaget", "Email to the business")}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {site.notifyEmail ? (
                    <>
                      <Badge tone="success" dot>
                        {t("På", "On")}
                      </Badge>
                      <code className="break-all font-mono text-xs text-neutral-800">{site.notifyEmail}</code>
                    </>
                  ) : (
                    <Badge tone="warning">{t("Ingen adress — inga mejl går ut", "No address — no emails are sent")}</Badge>
                  )}
                </div>
                <Link
                  href={`/admin/sites/${siteId}/installningar#notifyEmail`}
                  className={cn(linkClassName, "mt-2 inline-block text-xs")}
                >
                  {site.notifyEmail ? t("Ändra adress", "Change address") : t("Fyll i under Inställningar", "Add under Settings")}
                </Link>
              </div>
              <div className="rounded-lg border border-neutral-200 px-4 py-3 text-sm">
                <p className="text-xs font-medium text-neutral-500">{t("Mottagna förfrågningar", "Requests received")}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {quoteCount > 0 ? (
                    <>
                      <Badge tone="success" dot>
                        {t(`${quoteCount} st`, `${quoteCount}`)}
                      </Badge>
                      {lastQuoteAt ? (
                        <span className="text-neutral-500" title={formatDateTime(lastQuoteAt, t.lang)}>
                          {t("senast", "latest")} {relativeTime(lastQuoteAt, undefined, t.lang)}
                        </span>
                      ) : null}
                    </>
                  ) : (
                    <Badge tone="neutral">{t("Inga ännu", "None yet")}</Badge>
                  )}
                </div>
                <Link
                  href={`/admin/sites/${siteId}/forfragningar`}
                  className={cn(linkClassName, "mt-2 inline-block text-xs")}
                >
                  {t("Öppna Förfrågningar", "Open Quote requests")}
                </Link>
              </div>
            </div>

            <div className="space-y-2">
              <SubHeading>{t("Uppgradera paketet", "Upgrade the package")}</SubHeading>
              <CodeBlock code={QUOTE_INSTALL} language="bash" maxHeight={null} />
            </div>
            <div className="space-y-2">
              <SubHeading file={QUOTE_ACTION_FILE}>{"server action"}</SubHeading>
              <p className="text-sm text-neutral-500">
                {t(
                  "Anropen bär API-nyckeln och görs alltid på servern — aldrig i webbläsaren. Sajten sköter honeypot och tidsfälla; sitecms validerar fälten igen, rate-limitar per",
                  "The requests carry the API key and are always made on the server — never in the browser. The site handles the honeypot and time trap; sitecms validates the fields again, rate-limits per",
                )}{" "}
                <code className="font-mono">{"ipHash"}</code>{" "}
                {t(
                  "och skickar tillbaka fältfel på svenska. Namn, telefon (svenskt nummer), e-post, typ av jobb, beskrivning och samtycke (",
                  "and returns field errors in Swedish. Name, phone (Swedish number), email, type of job, description and consent (",
                )}
                <code className="font-mono">{"consent: true"}</code>
                {t(") krävs. Saltet till", ") are required. You choose the salt for")}{" "}
                <code className="font-mono">{"hashIp()"}</code> {t("väljer du själv, t.ex. som", "yourself, e.g. as")}{" "}
                <code className="font-mono">{"CMS_IP_SALT"}</code> {t("hos webbhotellet.", "at your host.")}
              </p>
              <CodeBlock code={npmQuoteSnippet()} filename={QUOTE_ACTION_FILE} language="ts" />
            </div>
            <p className="text-sm text-neutral-500">
              {t(
                "Bilagor går genom sajtens server action: Next.js tar som standard emot 1 MB där, så höj",
                "Attachments go through the site's server action: Next.js accepts 1 MB there by default, so raise",
              )}{" "}
              <code className="font-mono">{"experimental.serverActions.bodySizeLimit"}</code> {t("i", "in")}{" "}
              <code className="font-mono">{"next.config"}</code>{" "}
              {t(
                "om formuläret tar bilder. På Vercel är taket 4,5 MB per anrop, även om sitecms tillåter 10 MB per fil.",
                "if the form accepts images. On Vercel the limit is 4.5 MB per request, even though sitecms allows 10 MB per file.",
              )}{" "}
              <Link href={docs("#kod-quote", "#quote-requests")} className={linkClassName}>
                {t("Alla fält och gränser", "All fields and limits")}
              </Link>
            </p>
          </CardContent>
        </Card>

        {/* Utan npm */}
        <Collapsible id="utan-npm" summary={t("Utan npm-paket — kopiera koden till repot i stället", "Without the npm package — copy the code into your repo instead")}>
          <p className="text-sm text-neutral-500">
            {t("Samma sak som", "The same thing")} <code className="font-mono">{"sitecms-next"}</code>{" "}
            {t("gör, som filer i ditt eget repo. Kräver bara", "does, as files in your own repo. Requires only")}{" "}
            <code className="font-mono">{"CMS_API_KEY"}</code>
            {t(
              ", och revalidate-routen verifierar webhookens signatur med Web Crypto.",
              ", and the revalidate route verifies the webhook signature with Web Crypto. Comments in these files are in Swedish.",
            )}
          </p>

          <div className="space-y-2">
            <SubHeading file={SNIPPET_FILES.client}>{t("klienten", "the client")}</SubHeading>
            <p className="text-sm text-neutral-500">
              <code className="font-mono">{"getContent()"}</code>, <code className="font-mono">{"getPosts()"}</code>,{" "}
              <code className="font-mono">{"getPost(slug)"}</code> {t("och", "and")}{" "}
              <code className="font-mono">{t("block(content, sida, nyckel)", "block(content, page, key)")}</code>{" "}
              {t("som alltid returnerar", "which always returns")}{" "}
              <code className="font-mono">{"{ value, html, alt }"}</code>.
            </p>
            <CodeBlock code={clientSnippet(ctx)} filename={SNIPPET_FILES.client} language="ts" />
          </div>

          <div className="space-y-2">
            <SubHeading file={SNIPPET_FILES.revalidate}>{t("tar emot webhooken", "receives the webhook")}</SubHeading>
            <p className="text-sm text-neutral-500">
              {t("Verifierar signaturen med", "Verifies the signature with")} <code className="font-mono">{"CMS_API_KEY"}</code>{" "}
              ({t("godtar även en äldre", "also accepts an older")}{" "}
              <code className="font-mono">{"CMS_REVALIDATE_SECRET"}</code>) {t("och tömmer cachetaggen", "and clears the cache tag")}{" "}
              <code className="font-mono">sitecms</code>.
            </p>
            <CodeBlock code={revalidateRouteSnippet()} filename={SNIPPET_FILES.revalidate} language="ts" />
          </div>

          <div className="space-y-2">
            <SubHeading file={SNIPPET_FILES.config}>{t("sajtens sidor och fält", "the site's pages and fields")}</SubHeading>
            <CodeBlock code={configSnippet(ctx)} filename={SNIPPET_FILES.config} language="ts" />
          </div>

          <div className="space-y-2">
            <SubHeading file={SNIPPET_FILES.sync}>{t("skickar configen till sitecms", "sends the config to sitecms")}</SubHeading>
            <p className="text-sm text-neutral-500">
              {t(
                "Skapar sidor och fält som saknas och skriver ut en rapport. Avslutar med felkod 1 om något gick fel, så att bygget stoppas.",
                "Creates missing pages and fields and prints a report. Exits with error code 1 if something went wrong, so that the build stops.",
              )}
            </p>
            <CodeBlock code={syncScriptSnippet(ctx)} filename={SNIPPET_FILES.sync} language="ts" />
          </div>

          <div className="space-y-2">
            <SubHeading file={SNIPPET_FILES.packageJson}>{t("kör synken före varje build", "run the sync before each build")}</SubHeading>
            <p className="text-sm text-neutral-500">
              {t("Installera", "Install")} <code className="font-mono">{"tsx"}</code>{" "}
              {t(
                "som dev-beroende i kundsajten. Utan tsx (Node 22.6+) går det att köra",
                "as a dev dependency in the customer's site. Without tsx (Node 22.6+) you can run",
              )}{" "}
              <code className="font-mono">{STRIP_TYPES_COMMAND}</code> {t("i stället.", "instead.")}
            </p>
            <CodeBlock code={TSX_INSTALL} language="bash" maxHeight={null} />
            <CodeBlock code={packageJsonSnippet()} filename={SNIPPET_FILES.packageJson} language="json" maxHeight={null} />
          </div>

          <div className="space-y-2">
            <SubHeading>{t("Använd innehållet", "Use the content")}</SubHeading>
            <CodeBlock code={code(usageSnippet())} filename="app/page.tsx" language="tsx" />
            <p className="text-sm text-neutral-500">
              <code className="font-mono">{"next/image"}</code> {t("kräver att bildvärden finns i", "requires the image host to be in")}{" "}
              <code className="font-mono">{"images.remotePatterns"}</code>
              {t(", annars svarar", ", otherwise")} <code className="font-mono">{"/_next/image"}</code> {t("med 400:", "responds with 400:")}
            </p>
            <CodeBlock code={code(npmImagesConfigSnippet())} filename="next.config.ts" language="ts" maxHeight={null} />
          </div>
        </Collapsible>

        {/* Äldre integrationer */}
        <Collapsible
          id="aldre"
          summary={t("Äldre integrationer (före sitecms-next 0.3)", "Older integrations (before sitecms-next 0.3)")}
          defaultOpen={Boolean(newSecret)}
          badge={
            site.revalidateSecret ? (
              <Badge tone="success" dot>
                {t("Hemlighet konfigurerad", "Secret configured")}
              </Badge>
            ) : null
          }
        >
          <div className="space-y-2 text-sm text-neutral-600">
            <p>
              {t(
                "Sajter som kopplades med sitecms-next 0.2 eller den tidigare copy-paste-koden använder fyra miljövariabler och en revalidate-hemlighet. De fortsätter fungera som förut: sitecms skickar hemligheten i webhooken så länge den finns här, och API-adresserna med slug svarar likadant.",
                "Sites connected with sitecms-next 0.2 or the earlier copy-paste code use four environment variables and a revalidate secret. They keep working as before: sitecms sends the secret in the webhook as long as it exists here, and the API addresses with slug respond the same way.",
              )}
            </p>
            <p>
              {t("Efter uppgradering till 0.3 (kör", "After upgrading to 0.3 (run")} <code className="font-mono">{initCommand()}</code>
              {t(") räcker", "),")}{" "}
              <code className="font-mono">{"CMS_API_KEY"}</code> {t("—", "is enough —")}{" "}
              <code className="font-mono">{"CMS_API_URL"}</code>, <code className="font-mono">{"CMS_SITE"}</code> {t("och", "and")}{" "}
              <code className="font-mono">{"CMS_REVALIDATE_SECRET"}</code> {t("kan tas bort.", "can be removed.")}{" "}
              <Link href="/docs#uppgradera" className={linkClassName}>
                {t("Uppgradera från 0.2", "Upgrade from 0.2 (in Swedish)")}
              </Link>
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-neutral-200 px-4 py-3">
            <div className="text-sm">
              <p className="font-medium text-neutral-800">{t("Revalidate-hemlighet", "Revalidate secret")}</p>
              <p className="text-neutral-500">
                {newSecret
                  ? t(
                      "Ny hemlighet genererad — den finns i miljövariablerna nedan. Den gamla slutade fungera.",
                      "New secret generated — it is in the environment variables below. The old one has stopped working.",
                    )
                  : site.revalidateSecret
                    ? t(
                        "Konfigurerad. Visas bara när den genereras — regenerera om du behöver se den igen.",
                        "Configured. Only shown when generated — regenerate it if you need to see it again.",
                      )
                    : t("Ingen hemlighet. Behövs bara för integrationer före sitecms-next 0.3.", "No secret. Only needed for integrations before sitecms-next 0.3.")}
              </p>
            </div>
            <form action={regenerateRevalidateSecret.bind(null, siteId)}>
              <input type="hidden" name="returnTo" value="integration" />
              {site.revalidateSecret ? (
                <ConfirmButton
                  variant="secondary"
                  size="sm"
                  confirmText={t(
                    "Regenerera hemligheten? Den gamla slutar fungera omedelbart och måste bytas på kundsajten.",
                    "Regenerate the secret? The old one stops working immediately and must be replaced on the customer's site.",
                  )}
                >
                  {t("Regenerera hemlighet", "Regenerate secret")}
                </ConfirmButton>
              ) : (
                <SubmitButton variant="secondary" size="sm" pendingText={t("Genererar…", "Generating…")}>
                  {t("Generera hemlighet", "Generate secret")}
                </SubmitButton>
              )}
            </form>
          </div>

          <div className="space-y-2">
            <SubHeading>{t("De fyra variablerna", "The four variables")}</SubHeading>
            {newKey || newSecret ? (
              <Alert tone="warning">
                {t("Blocket innehåller", "The block contains")}{" "}
                {newKey && newSecret ? t("nyckeln och hemligheten", "the key and the secret") : newKey ? t("nyckeln", "the key") : t("hemligheten", "the secret")}{" "}
                {t(
                  "i klartext. Kopiera det nu — det visas inte igen när du lämnar sidan.",
                  "in plain text. Copy it now — it won't be shown again once you leave the page.",
                )}
              </Alert>
            ) : (
              <p className="text-sm text-neutral-500">
                {t("Nyckel och hemlighet visas bara direkt efter att de skapats.", "Key and secret are only shown right after they are created.")}
              </p>
            )}
            <CodeBlock code={legacyEnv} filename={SNIPPET_FILES.env} language="env" maxHeight={null} />
          </div>
        </Collapsible>

        <p className="flex items-center gap-2 text-xs text-neutral-500">
          <Terminal aria-hidden className="size-3.5" />
          {t("Kör", "Run")} <code className="font-mono">{"npx sitecms-next check"}</code>{" "}
          {t("på kundsajten för att se att nyckeln fungerar.", "on the customer's site to check that the key works.")}
        </p>
      </div>
    </div>
  );
}
