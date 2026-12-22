/**
 * Kodsnuttar och texter som utvecklaren (eller deras AI-assistent) använder
 * för att koppla en kundsajt. Används av integrationssidan i panelen, av
 * sidan "Ny sajt", av /docs och av /llms.txt. Snuttarna är vanliga strängar —
 * inget här körs i sitecms.
 *
 * OBS: `${...}` och backticks som ska hamna i den genererade koden är
 * escapade (`\${`, `` \` ``). Den genererade koden typkontrolleras genom att
 * skriva ut snuttarna till en temp-katalog och köra tsc mot projektets
 * next-typer — gör om det om du ändrar något.
 */

import { EN_FRAMEWORK_REQUIRES } from "./en/facts";
import { FRAMEWORKS } from "./site-facts";
import type { UiLang } from "./ui-lang";

export type SnippetContext = {
  /** Bas-URL till sitecms, utan avslutande snedstreck. */
  apiUrl: string;
  /** Sajtens slug i sitecms (bara för äldre integrationer). */
  site: string;
  /** Kundsajtens domän (utan https://) om den är känd — används i exempel. */
  domain?: string | null;
};

/** sitecms publika adress. Standard i sitecms-next 0.3 och i snuttarna. */
export const DEFAULT_CMS_URL = "https://sitecms.se";
/** Maskinläsbar beskrivning av integrationen för AI-assistenter. */
export const LLMS_TXT_URL = `${DEFAULT_CMS_URL}/llms.txt`;
export const DOCS_URL = `${DEFAULT_CMS_URL}/docs`;
/** OpenAPI 3.1-specifikationen för det publika API:t (public/openapi.json, skrivs av scripts/openapi.mjs). */
export const OPENAPI_URL = `${DEFAULT_CMS_URL}/openapi.json`;
export const PLACEHOLDER_SITE = "din-sajt";

/** Var revalidate-routen hamnar på kundsajten (init och snuttarna nedan). */
export const REVALIDATE_ROUTE_PATH = "/api/sitecms/revalidate";

/** Nyckelbaserade API-routes (sajten avgörs av API-nyckeln). */
export const SITE_API_PATH = "/api/v1/site";
/** Äldre slug-routes — finns kvar och svarar likadant. */
export const LEGACY_SITE_API_PATH = "/api/v1/sites";

export const SNIPPET_FILES = {
  client: "lib/sitecms.ts",
  revalidate: "app/api/sitecms/revalidate/route.ts",
  config: "sitecms.config.ts",
  sync: "scripts/sitecms-sync.ts",
  env: ".env.local",
  packageJson: "package.json",
} as const;

function trimUrl(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

function exampleOrigin(domain?: string | null): string {
  const cleaned = domain?.trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
  return `https://${cleaned || "exempel.se"}`;
}

/** Värdar som är samma sitecms som standardadressen (gamla adressen m.fl.). */
const DEFAULT_CMS_HOSTS = ["sitecms.se", "www.sitecms.se", "sitecms-zeta.vercel.app"];

/** true om adressen är sitecms standardadress (då behövs ingen CMS_API_URL). */
export function isDefaultCmsUrl(url: string): boolean {
  try {
    const parsed = new URL(trimUrl(url));
    return parsed.protocol === "https:" && DEFAULT_CMS_HOSTS.includes(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Adressen som snuttarna ska använda: standardadressen för sitecms egna
 * värdar, annars den här installationens adress (t.ex. lokal utveckling).
 */
export function snippetApiUrl(cmsUrl: string): string {
  return isDefaultCmsUrl(cmsUrl) ? DEFAULT_CMS_URL : trimUrl(cmsUrl);
}

// ---------------------------------------------------------------------------
// Miljövariabler
// ---------------------------------------------------------------------------

export const API_KEY_PLACEHOLDER = "<klistra-in-api-nyckeln>";
export const SECRET_PLACEHOLDER = "<klistra-in-revalidate-hemligheten>";

/**
 * Nyckeln som den visas i kodrutor i panelen: början + punkter. Kopiera-
 * knappen kopierar det riktiga värdet (CodeBlock copyValue), så att nyckeln
 * inte syns i klartext på skärmen (skärmdelning, skärmdumpar).
 */
export function maskKeyForDisplay(key: string): string {
  return `${key.slice(0, 5)}${"•".repeat(12)}`;
}

/** Den enda variabeln en ny integration behöver. */
export function envSnippet({ apiKey }: { apiKey?: string | null } = {}): string {
  return `CMS_API_KEY=${apiKey || API_KEY_PLACEHOLDER}`;
}

export type LegacyEnvSnippetValues = SnippetContext & {
  /** Klartextnyckel — bara precis efter att den skapats. Annars platshållare. */
  apiKey?: string | null;
  /** Klartexthemlighet — bara precis efter att den skapats. Annars platshållare. */
  revalidateSecret?: string | null;
};

/** De fyra variablerna som integrationer före sitecms-next 0.3 använder. */
export function legacyEnvSnippet({ apiUrl, site, apiKey, revalidateSecret }: LegacyEnvSnippetValues): string {
  return [
    `CMS_API_URL=${trimUrl(apiUrl)}`,
    `CMS_SITE=${site}`,
    `CMS_API_KEY=${apiKey || API_KEY_PLACEHOLDER}`,
    `CMS_REVALIDATE_SECRET=${revalidateSecret || SECRET_PLACEHOLDER}`,
  ].join("\n");
}

// ---------------------------------------------------------------------------
// npm-vägen (rekommenderad): sitecms-next
// ---------------------------------------------------------------------------

export const NPM_PACKAGE = "sitecms-next";
export const NPM_INSTALL = "npm install sitecms-next";
export const NPM_UPGRADE = "npm install sitecms-next@latest";
export const NPM_CHECK = "npx sitecms-next check";
export const NPM_SYNC = "npx sitecms-next sync";
export const INIT_COMMAND = "npx sitecms-next init";

/** `npx sitecms-next init <nyckel>` — utan nyckel om den inte är känd. */
export function initCommand(apiKey?: string | null): string {
  return apiKey ? `${INIT_COMMAND} ${apiKey}` : INIT_COMMAND;
}

/** Vad `init` gör, i ordning. Samma lista i panelen, /docs och /llms.txt. */
export const INIT_STEPS: readonly string[] = [
  "kontrollerar nyckeln mot sitecms och sparar CMS_API_KEY i .env.local (som läggs i .gitignore)",
  "installerar sitecms-next i projektet",
  `skapar ${SNIPPET_FILES.revalidate}, som tar emot webhooken när kunden sparar`,
  // Literal sökvägar: PREVIEW_FILES/ANALYTICS_FILES definieras längre ner i filen.
  "skapar app/api/sitecms/preview/route.ts (live-förhandsgranskning) och app/api/sitecms/events/route.ts (trafik) — layouten rörs inte",
  `skapar ${SNIPPET_FILES.config} — från strukturen som redan finns i sitecms, annars ett exempel`,
  'lägger till "prebuild": "sitecms-next sync" i package.json och synkar fälten direkt',
];

/** INIT_STEPS på engelska (panelen på engelska). Samma ordning. */
export const INIT_STEPS_EN: readonly string[] = [
  "checks the key against sitecms and saves CMS_API_KEY in .env.local (which is added to .gitignore)",
  "installs sitecms-next in the project",
  `creates ${SNIPPET_FILES.revalidate}, which receives the webhook when the customer saves`,
  "creates app/api/sitecms/preview/route.ts (live preview) and app/api/sitecms/events/route.ts (traffic) — the layout is not touched",
  `creates ${SNIPPET_FILES.config} — from the structure already in sitecms, otherwise an example`,
  'adds "prebuild": "sitecms-next sync" to package.json and syncs the fields right away',
];

/** Platshållare och kommentarer i snuttarna som visas i panelens huvudsteg. */
const SNIPPET_EN: readonly (readonly [sv: string, en: string])[] = [
  ["<klistra-in-api-nyckeln>", "<paste-the-api-key>"], // ui-lang-ok
  ["<klistra-in-revalidate-hemligheten>", "<paste-the-revalidate-secret>"], // ui-lang-ok
  ["— en serverkomponent", "— a server component"], // ui-lang-ok
  ["— exempel (serverkomponent)", "— example (server component)"], // ui-lang-ok
  ["— next/image med bilder från sitecms", "— next/image with images from sitecms"], // ui-lang-ok
  ["Bilder som kunden laddar upp i panelen. Lägg till värdar för egna default-bilder.", "Images the customer uploads in the panel. Add hosts for your own default images."], // ui-lang-ok
  ["Renderar ingenting utanför förhandsgranskningen.", "Renders nothing outside the preview."], // ui-lang-ok
  ["klickbar i förhandsgranskningen", "clickable in the preview"], // ui-lang-ok
  ["Ta bort X-Frame-Options om sajten sätter den — CSP:n ersätter den.", "Remove X-Frame-Options if the site sets it — the CSP replaces it."], // ui-lang-ok
  ["Renderar ingenting i förhandsgranskningen. Inga cookies.", "Renders nothing in the preview. No cookies."], // ui-lang-ok
];

/**
 * Snutten med engelska platshållare och kommentarer (bara de som står i SNIPPET_EN).
 * Svenska (standard) returneras oförändrad.
 */
export function localizeSnippet(code: string, lang: UiLang = "sv"): string {
  return lang === "en" ? SNIPPET_EN.reduce((out, [sv, en]) => out.replaceAll(sv, en), code) : code;
}

/** app/api/sitecms/revalidate/route.ts med paketet: en rad. */
export function npmRevalidateSnippet(): string {
  return `export { POST } from "sitecms-next/revalidate";`;
}

/** sitecms.config.ts med defineConfig från paketet. */
export function npmConfigSnippet({ domain }: Pick<SnippetContext, "domain"> = {}): string {
  const origin = exampleOrigin(domain);
  return `import { defineConfig } from "sitecms-next";

// Vilka sidor och fält kunden ska kunna redigera. Synkas till sitecms med
// "sitecms-next sync" (prebuild). Kundens innehåll skrivs aldrig över;
// nya fält får sitt default-värde.
export default defineConfig({
  pages: [
    {
      slug: "home",
      title: "Startsida",
      description: "Det besökaren ser först.",
      blocks: [
        { key: "hero.title", label: "Rubrik", help: "Max 60 tecken", default: "Välkommen" },
        {
          key: "hero.image",
          type: "image",
          label: "Hero-bild",
          default: "${origin}/hero.jpg",
          defaultAlt: "Byggarbetare på ett tak",
        },
        { key: "intro.body", type: "richtext", label: "Ingress" },
      ],
    },
  ],
});
`;
}

/** package.json-utdrag: synka strukturen före varje build. */
export function npmPackageJsonSnippet(): string {
  return `{
  "scripts": {
    "prebuild": "sitecms-next sync"
  }
}`;
}

/** Användning i en sida med paketet (läser CMS_API_KEY från env). */
export function npmUsageSnippet(): string {
  return `// app/page.tsx — en serverkomponent
import Image from "next/image";
import { block, getContent, image, text } from "sitecms-next";

export default async function Home() {
  const content = await getContent();
  const hero = image(content, "home", "hero.image");

  return (
    <main>
      <h1>{text(content, "home", "hero.title", "Välkommen")}</h1>
      {hero ? <Image src={hero.src} alt={hero.alt} width={1200} height={630} /> : null}
      <div dangerouslySetInnerHTML={{ __html: block(content, "home", "intro.body").html }} />
    </main>
  );
}`;
}

/**
 * Förklaringen till npmImagesConfigSnippet (markdown med `kod`), samma text i guiderna under
 * lib/pages. Panelen och /docs säger samma sak i JSX.
 */
export const NPM_IMAGES_NOTE =
  "`next/image` visar bara bilder från värdar som finns i `images.remotePatterns`. Bilder som kunden laddar upp i panelen ligger på Vercel Blob. Utan raden nedan svarar `/_next/image` med 400 (`\"url\" parameter is not allowed`) och bilden syns inte. Vill du slippa konfigurationen, använd `<img>` i stället.";

/**
 * next.config för `next/image` i npmUsageSnippet: bilder som kunden laddar upp i panelen ligger
 * på Vercel Blob. Utan remotePatterns svarar /_next/image 400 ("url" parameter is not allowed).
 */
export function npmImagesConfigSnippet(): string {
  return `// next.config.ts — next/image med bilder från sitecms
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Bilder som kunden laddar upp i panelen. Lägg till värdar för egna default-bilder.
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }],
  },
};

export default nextConfig;`;
}

/** Next.js 16 med `cacheComponents: true` (standard i create-next-app): hämtningen i "use cache". */
export function npmCacheComponentsSnippet(): string {
  return `// app/page.tsx — Next.js 16 med cacheComponents: true
import { cacheTag } from "next/cache";
import { getContent, isPreview, text } from "sitecms-next";

// Cachas tills revalidate-routen tömmer taggen "sitecms".
async function hamtaInnehall() {
  "use cache";
  cacheTag("sitecms");
  return getContent();
}

export default async function Home() {
  // I förhandsgranskningen hämtas osparade ändringar, utan cache.
  const content = (await isPreview()) ? await getContent() : await hamtaInnehall();
  return <h1>{text(content, "home", "hero.title", "Välkommen")}</h1>;
}`;
}

/** SEO med paketet. */
export function npmSeoSnippet(): string {
  return `// app/page.tsx
import type { Metadata } from "next";
import { getContent, seo } from "sitecms-next";

export async function generateMetadata(): Promise<Metadata> {
  const meta = seo(await getContent(), "home");
  return {
    title: meta?.title ?? undefined,
    description: meta?.description ?? undefined,
    openGraph: meta?.ogImage ? { images: [meta.ogImage] } : undefined,
  };
}`;
}

/** Inlägg med paketet. */
export function npmPostsSnippet(): string {
  return `// app/nyheter/[slug]/page.tsx
import { notFound } from "next/navigation";
import { getPost } from "sitecms-next";

export default async function Post({ params }: { params: Promise<{ slug: string }> }) {
  const post = await getPost((await params).slug);
  if (!post) notFound();
  return (
    <article>
      <h1>{post.title}</h1>
      <div dangerouslySetInnerHTML={{ __html: post.bodyHtml }} />
    </article>
  );
}`;
}

/** Flera sajter eller egna värden: explicit klient. */
export function npmExplicitClientSnippet(): string {
  return `import { createSitecms } from "sitecms-next";

// Nyckeln avgör vilken sajt innehållet hämtas från.
export const cms = createSitecms({ apiKey: process.env.CMS_API_KEY_ANNAN! });

const content = await cms.getContent();`;
}

/** Egen route-handler som verifierar webhooken med verifyWebhook. */
export function npmVerifyWebhookSnippet(): string {
  return `// app/api/sitecms/revalidate/route.ts — egen variant
import { revalidatePath, revalidateTag } from "next/cache";
import { verifyWebhook } from "sitecms-next";

export async function POST(request: Request) {
  // Läs bodyn exakt en gång — signaturen gäller de exakta bytes som skickades.
  const rawBody = await request.text();
  // Läser CMS_API_KEY (och ev. CMS_REVALIDATE_SECRET) från miljön.
  if (!(await verifyWebhook({ rawBody, headers: request.headers }))) {
    return Response.json({ revalidated: false }, { status: 401 });
  }
  revalidateTag("sitecms");
  revalidatePath("/sitemap.xml");
  return Response.json({ revalidated: true });
}`;
}

// ---------------------------------------------------------------------------
// Prompt till AI-assistenter (ChatGPT, Cursor, Claude …)
// ---------------------------------------------------------------------------

/**
 * Paketet och kommandot per ramverk, i den ordning de visas i prompten och
 * i INTEGRATION_DOCS. Härlett ur FRAMEWORKS i lib/site-facts.ts (som
 * scripts/check-public.ts jämför med packages/<paket>/package.json).
 */
export const FRAMEWORK_PACKAGES: readonly { framework: string; pkg: string; init: string; requires: string }[] = FRAMEWORKS.map((f) => ({
  framework: f.key === "js" ? "Annat eller inget ramverk" : f.name,
  pkg: f.pkg,
  init: f.init,
  requires: f.key === "js" ? `Node ${f.node} eller senare` : f.requires,
}));

/** Node-kravet ordagrant ur `engines` i packages/<paket>/package.json (via FRAMEWORKS). */
export const NODE_ENGINES: Readonly<Record<string, string>> = Object.fromEntries(FRAMEWORKS.map((f) => [f.pkg, f.engines]));

/** aiPromptSnippet på engelska, för panelen på engelska. */
export function aiPromptSnippetEn(): string {
  return `Connect this site to sitecms so that the customer can change text and images themselves. Read ${LLMS_TXT_URL} first – it has the whole integration and the API (in Swedish).

Choose the npm package for the site's framework and run its init command in the project root (or ask me to run it – I have the API key):
${FRAMEWORKS.map((f) => `- ${f.name} (${EN_FRAMEWORK_REQUIRES[f.key]}): ${f.pkg} → ${f.init}`).join("\n")}
There is no npm package called just "sitecms"; the command is always named after the package.

Rules:
1. Use the package above. Don't write your own CMS client or your own fetch against sitecms – the package handles caching, the webhook and the preview.
2. init saves CMS_API_KEY in .env.local (Nuxt: .env), creates ${SNIPPET_FILES.config} and a prebuild step that syncs the fields. Never write the API key in the code and don't ask me to paste it in the chat.
3. Declare in ${SNIPPET_FILES.config} all text and images the customer should be able to change. Block types: text, richtext, image. Give every field a label, help and default with the current content. Repeated content (staff, references, projects) is declared as collections. Don't hardcode the content.
4. Fetch the content on the server only, never in the browser or in a client component (that exposes the API key): Next.js in server components with getContent(); Astro in frontmatter with getContent({ request: Astro }); Nuxt with useSitecmsContent(); SvelteKit with sitecms(event) in +page.server.ts; sitecms-js with createSitecms() on the server or at build time. The helpers text(), image(), block() and seo() are in every package.
5. Mark the elements that show the fields with editable("page", "key") so they can be clicked in the panel's preview, and follow the package README for the layout steps (preview and cookie-free traffic).
6. The only environment variable required is CMS_API_KEY. Remind me to add it at the host too.

Also for Next.js (sitecms-next@latest):
7. Traffic: init has created app/api/sitecms/events/route.ts. Put <SitecmsAnalytics /> from "sitecms-next/analytics" last in <body> in app/layout.tsx. It is cookie-free, so no cookie notice is needed for it.
8. Live preview: init has created app/api/sitecms/preview/route.ts. Put <SitecmsPreview /> from "sitecms-next/preview" last in <body> and headers: previewFrameHeaders() (from "sitecms-next/preview") in next.config (remove X-Frame-Options). Turn off tracking (GTM, Vercel Analytics etc.) and lock forms when draftMode() is on.
9. If the site has a quote or contact form: send it with submitQuoteRequest() (and attachments with uploadQuoteAttachment() first) from "sitecms-next" in a server action — never from the browser. Keep the honeypot and time trap, send ipHash from hashIp(ip, process.env.CMS_IP_SALT) and show the field errors from SitecmsError.fields. Phone and consent (consent: true) are required. Example: ${DEFAULT_CMS_URL}/en/docs#quote-requests.`;
}

/** Kopierbar instruktion. Innehåller aldrig någon nyckel. Fungerar för alla ramverk. */
export function aiPromptSnippet(): string {
  return `Koppla den här sajten till sitecms så att kunden kan ändra texter och bilder själv. Läs ${LLMS_TXT_URL} först – där finns hela integrationen och API:t.

Välj npm-paket efter sajtens ramverk och kör dess init-kommando i projektets rot (eller be mig köra det – jag har API-nyckeln):
${FRAMEWORK_PACKAGES.map((f) => `- ${f.framework} (${f.requires}): ${f.pkg} → ${f.init}`).join("\n")}
Det finns inget npm-paket som heter bara "sitecms"; kommandot heter alltid som paketet.

Regler:
1. Använd paketet ovan. Skriv ingen egen CMS-klient och ingen egen fetch mot sitecms – paketet sköter cachen, webhooken och förhandsgranskningen.
2. init sparar CMS_API_KEY i .env.local (Nuxt: .env), skapar ${SNIPPET_FILES.config} och ett prebuild-steg som synkar fälten. Skriv aldrig API-nyckeln i koden och be mig inte klistra in den i chatten.
3. Deklarera i ${SNIPPET_FILES.config} alla texter och bilder som kunden ska kunna ändra. Blocktyper: text, richtext, image. Ge varje fält label, help och default med det nuvarande innehållet. Upprepat innehåll (medarbetare, referenser, projekt) deklareras som collections. Hårdkoda inte innehållet.
4. Hämta innehållet bara på servern, aldrig i webbläsaren eller i en klientkomponent (då exponeras API-nyckeln): Next.js i serverkomponenter med getContent(); Astro i frontmatter med getContent({ request: Astro }); Nuxt med useSitecmsContent(); SvelteKit med sitecms(event) i +page.server.ts; sitecms-js med createSitecms() på servern eller vid bygget. Hjälparna text(), image(), block() och seo() finns i alla paket.
5. Markera elementen som visar fälten med editable("sida", "nyckel") så att de går att klicka på i panelens förhandsgranskning, och följ paketets README för layoutstegen (förhandsgranskning och cookiefri trafik).
6. Den enda miljövariabeln som krävs är CMS_API_KEY. Påminn mig om att lägga in den hos webbhotellet också.

Dessutom för Next.js (sitecms-next@latest):
7. Trafik: init har skapat app/api/sitecms/events/route.ts. Lägg <SitecmsAnalytics /> från "sitecms-next/analytics" sist i <body> i app/layout.tsx. Den är cookiefri, så inget cookie-meddelande behövs för den.
8. Live-förhandsgranskning: init har skapat app/api/sitecms/preview/route.ts. Lägg <SitecmsPreview /> från "sitecms-next/preview" sist i <body> och headers: previewFrameHeaders() (från "sitecms-next/preview") i next.config (ta bort X-Frame-Options). Stäng av spårning (GTM, Vercel Analytics o.d.) och lås formulär när draftMode() är på.
9. Har sajten ett offert- eller kontaktformulär: skicka det med submitQuoteRequest() (och bilagor med uploadQuoteAttachment() först) från "sitecms-next" i en server action — aldrig från webbläsaren. Behåll honeypot och tidsfälla, skicka ipHash från hashIp(ip, process.env.CMS_IP_SALT) och visa fältfelen från SitecmsError.fields. Telefon och samtycke (consent: true) är obligatoriska. Exempel: ${DOCS_URL}#kod-quote.`;
}

// ---------------------------------------------------------------------------
// Copy-paste utan npm: lib/sitecms.ts
// ---------------------------------------------------------------------------

export function clientSnippet({ apiUrl = DEFAULT_CMS_URL }: { apiUrl?: string } = {}): string {
  return `// lib/sitecms.ts — sitecms-klient för Next.js App Router. Inga beroenden.
// Kräver bara CMS_API_KEY (sajten avgörs av nyckeln). Allt hämtas med
// cache-taggen "sitecms" och töms av app/api/sitecms/revalidate/route.ts när
// innehåll sparas i panelen. Använd bara i serverkomponenter.

// || (inte ??) så att en tom CMS_API_URL också ger standardadressen.
const API_URL = (process.env.CMS_API_URL?.trim() || "${trimUrl(apiUrl)}").replace(/\\/+$/, "");

export type BlockType = "text" | "richtext" | "image";

export type Block = {
  key: string;
  type: BlockType;
  /** Text, markdown (richtext) eller bild-URL (image). */
  value: string | null;
  /** Bildbeskrivning för image-block, annars null. */
  alt: string | null;
  /** Färdig HTML för richtext-block, annars null. */
  html: string | null;
  label?: string | null;
};

export type Page = {
  slug: string;
  title: string;
  description?: string | null;
  blocks: Block[];
};

export type Service = {
  title: string;
  description: string | null;
  price: string | null;
};

export type Seo = {
  pageSlug: string;
  title: string | null;
  description: string | null;
  ogImage: string | null;
};

export type Content = {
  site: { name: string; domain: string | null };
  pages: Page[];
  services: Service[];
  seo: Seo[];
};

export type PostSummary = {
  slug: string;
  title: string;
  excerpt: string | null;
  coverImage: string | null;
  coverImageAlt: string | null;
  publishedAt: string | null;
};

export type Post = PostSummary & {
  /** Markdown. */
  body: string | null;
  /** body renderad till HTML. */
  bodyHtml: string;
};

export class SitecmsError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "SitecmsError";
  }
}

async function request<T>(path: string): Promise<T | null> {
  // trim(): en nyckel inklistrad hos webbhotellet får ofta med ett radbyte.
  const apiKey = process.env.CMS_API_KEY?.trim();
  if (!apiKey) throw new SitecmsError("sitecms: CMS_API_KEY saknas i miljön.", 500);

  const res = await fetch(\`\${API_URL}/api/v1/site\${path}\`, {
    headers: { "x-api-key": apiKey },
    next: { tags: ["sitecms"] },
  });

  if (res.status === 404 && path.startsWith("/posts/")) return null;

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new SitecmsError(\`sitecms: \${body?.error ?? res.statusText} (HTTP \${res.status}, \${path})\`, res.status);
  }

  return (await res.json()) as T;
}

/** Hela sajtens innehåll: sidor med block, tjänster och SEO. */
export async function getContent(): Promise<Content> {
  return (await request<Content>("/content"))!;
}

/** Publicerade inlägg, nyast först (utan brödtext). */
export async function getPosts(): Promise<PostSummary[]> {
  const data = await request<{ posts: PostSummary[] }>("/posts");
  return data?.posts ?? [];
}

/** Ett publicerat inlägg, eller null om det inte finns. */
export async function getPost(slug: string): Promise<Post | null> {
  const data = await request<{ post: Post }>(\`/posts/\${encodeURIComponent(slug)}\`);
  return data?.post ?? null;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Ett block som alltid går att rendera: tomma strängar i stället för null.
 * \`html\` är färdig HTML för richtext och HTML-escapad text för övriga typer.
 */
export function block(content: Content, pageSlug: string, key: string): { value: string; html: string; alt: string } {
  const found = content.pages.find((p) => p.slug === pageSlug)?.blocks.find((b) => b.key === key);
  const value = found?.value ?? "";
  return {
    value,
    html: found?.html ?? escapeHtml(value),
    alt: found?.alt ?? "",
  };
}

/** Textvärdet för ett block, eller \`fallback\` om det är tomt. */
export function text(content: Content, pageSlug: string, key: string, fallback = ""): string {
  return block(content, pageSlug, key).value || fallback;
}

/** Bild-URL + alt-text för ett image-block, eller null om ingen bild är vald. */
export function image(content: Content, pageSlug: string, key: string): { src: string; alt: string } | null {
  const { value, alt } = block(content, pageSlug, key);
  return value ? { src: value, alt } : null;
}

/** SEO-uppgifter för en sida (passar i generateMetadata). */
export function seo(content: Content, pageSlug: string): Seo | null {
  return content.seo.find((s) => s.pageSlug === pageSlug) ?? null;
}
`;
}

// ---------------------------------------------------------------------------
// Copy-paste utan npm: app/api/sitecms/revalidate/route.ts
// ---------------------------------------------------------------------------

export function revalidateRouteSnippet(): string {
  return `// app/api/sitecms/revalidate/route.ts — sitecms anropar den här när innehåll sparas.
// Verifierar webhookens v1-signatur med CMS_API_KEY (Web Crypto — fungerar i
// Node och Edge). Äldre integrationer med CMS_REVALIDATE_SECRET godtas också.
import { revalidateTag } from "next/cache";

export const dynamic = "force-dynamic";

/** Hur gammal en webhook får vara (sekunder). */
const MAX_AGE_SECONDS = 300;
const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(value: string): Promise<string> {
  return toHex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
}

async function hmacSha256Hex(key: string, message: string): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return toHex(await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(message)));
}

/** Jämför i konstant tid (hashar först så att längden inte läcker). */
async function safeEqual(a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([sha256Hex(a), sha256Hex(b)]);
  let diff = 0;
  for (let i = 0; i < ha.length; i++) diff |= ha.charCodeAt(i) ^ hb.charCodeAt(i);
  return diff === 0;
}

/**
 * x-sitecms-signature: v1=<hex>[,v1=<hex>…] där
 * hex = HMAC-SHA256(nyckel = sha256hex(CMS_API_KEY), meddelande = \`\${timestamp}.\${rawBody}\`).
 */
async function hasValidSignature(request: Request, rawBody: string, apiKey: string): Promise<boolean> {
  const timestamp = request.headers.get("x-sitecms-timestamp") ?? "";
  const header = request.headers.get("x-sitecms-signature") ?? "";
  if (!/^\\d+$/.test(timestamp) || !header) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > MAX_AGE_SECONDS) return false;

  const expected = await hmacSha256Hex(await sha256Hex(apiKey), \`\${timestamp}.\${rawBody}\`);
  let valid = false;
  for (const part of header.split(",")) {
    const [version, signature] = part.trim().split("=");
    if (version === "v1" && signature && (await safeEqual(signature.toLowerCase(), expected))) valid = true;
  }
  return valid;
}

/** Äldre form: { "secret": "…" } i bodyn, jämförd med CMS_REVALIDATE_SECRET. */
async function hasValidLegacySecret(rawBody: string, expected: string): Promise<boolean> {
  let body: { secret?: unknown } | null = null;
  try {
    body = JSON.parse(rawBody) as { secret?: unknown } | null;
  } catch {
    return false;
  }
  const secret = typeof body?.secret === "string" ? body.secret : "";
  return secret !== "" && (await safeEqual(secret, expected));
}

export async function POST(request: Request) {
  // trim(): en nyckel inklistrad hos webbhotellet får ofta med ett radbyte.
  const apiKey = process.env.CMS_API_KEY?.trim();
  const legacySecret = process.env.CMS_REVALIDATE_SECRET;
  if (!apiKey && !legacySecret) {
    return Response.json({ revalidated: false, error: "CMS_API_KEY saknas på kundsajten" }, { status: 500 });
  }

  const rawBody = await request.text();
  const valid =
    (apiKey ? await hasValidSignature(request, rawBody, apiKey) : false) ||
    (legacySecret ? await hasValidLegacySecret(rawBody, legacySecret) : false);

  if (!valid) {
    return Response.json({ revalidated: false, error: "Ogiltig eller för gammal signatur" }, { status: 401 });
  }

  // Next.js 16: { expire: 0 } ger färskt innehåll direkt (formen med bara taggen är utfasad).
  // Next.js 14–15 tar bara taggen och ignorerar det andra argumentet.
  (revalidateTag as (tag: string, profile?: { expire?: number }) => void)("sitecms", { expire: 0 });
  return Response.json({ revalidated: true });
}
`;
}

// ---------------------------------------------------------------------------
// Copy-paste utan npm: sitecms.config.ts
// ---------------------------------------------------------------------------

export function configSnippet({ domain }: Pick<SnippetContext, "domain"> = {}): string {
  const origin = exampleOrigin(domain);
  return `// sitecms.config.ts — vilka sidor och fält sajten har.
// Synkas till sitecms med scripts/sitecms-sync.ts (körs före varje build).
// Befintligt innehåll skrivs aldrig över; nya fält får sitt default-värde.

export type SitecmsBlock = {
  /** Unik per sida. a–z, 0–9, punkt, bindestreck, understreck. T.ex. "hero.title". */
  key: string;
  type: "text" | "richtext" | "image";
  /** Etiketten kunden ser i panelen. */
  label?: string;
  /** Hjälptext under fältet. */
  help?: string;
  /** Startvärde (text, markdown eller bild-URL). */
  default?: string;
  /** Startvärde för bildens alt-text (bara image). */
  defaultAlt?: string;
};

export type SitecmsPage = {
  slug: string;
  title: string;
  description?: string;
  blocks: SitecmsBlock[];
};

export type SitecmsConfig = {
  version: 1;
  pages: SitecmsPage[];
  /** true tar bort block och tomma sidor som inte längre finns här. */
  prune?: boolean;
};

const config: SitecmsConfig = {
  version: 1,
  pages: [
    {
      slug: "home",
      title: "Startsida",
      description: "Det besökaren ser först.",
      blocks: [
        { key: "hero.title", type: "text", label: "Rubrik", help: "Max 60 tecken", default: "Välkommen" },
        {
          key: "hero.image",
          type: "image",
          label: "Hero-bild",
          default: "${origin}/hero.jpg",
          defaultAlt: "Byggarbetare",
        },
        { key: "intro.body", type: "richtext", label: "Ingress" },
      ],
    },
  ],
  prune: false,
};

export default config;
`;
}

// ---------------------------------------------------------------------------
// Copy-paste utan npm: scripts/sitecms-sync.ts
// ---------------------------------------------------------------------------

export function syncScriptSnippet({ apiUrl = DEFAULT_CMS_URL }: { apiUrl?: string } = {}): string {
  return `// scripts/sitecms-sync.ts — skickar sitecms.config.ts till sitecms.
// Kör: npx tsx scripts/sitecms-sync.ts [--strict]
//  (eller node --experimental-strip-types scripts/sitecms-sync.ts)
// Läser CMS_API_KEY (och valfritt CMS_API_URL, SITE_URL) från miljön eller .env.local / .env.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { SitecmsConfig } from "../sitecms.config";

type SyncReport = {
  ok: true;
  created: { pages: number; blocks: number };
  updated: { pages: number; blocks: number };
  orphans: { pageSlug: string; key: string }[];
  pruned?: { pages?: number; blocks?: number };
  revalidateUrl?: string | null;
};

type SyncError = { error?: string; issues?: unknown[] };

/**
 * Läser KEY=värde från .env.local och .env (enkel läsare — fungerar i alla
 * Node-versioner, till skillnad från process.loadEnvFile som kräver 20.12+).
 * Skriver aldrig över variabler som redan finns i miljön, och .env.local
 * vinner över .env.
 */
function loadEnv(): void {
  for (const file of [".env.local", ".env"]) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split(/\\r?\\n/)) {
      const match = /^\\s*(?:export\\s+)?([A-Za-z_][A-Za-z0-9_]*)\\s*=\\s*(.*?)\\s*$/.exec(line);
      if (!match || process.env[match[1]] !== undefined) continue;
      const quoted = /^(["'])(.*)\\1$/.exec(match[2]);
      process.env[match[1]] = quoted ? quoted[2] : match[2].replace(/\\s+#.*$/, "");
    }
  }
}

/**
 * Sajtens publika adress, om webbhotellet berättar den. sitecms använder den
 * för att fylla i revalidate-URL:en när den saknas (skriver aldrig över).
 */
function siteUrl(): string | undefined {
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const candidates = [
    process.env.SITE_URL, // eget värde
    process.env.NEXT_PUBLIC_SITE_URL,
    vercelHost ? \`https://\${vercelHost}\` : undefined, // Vercel
    process.env.NETLIFY ? process.env.URL : undefined, // Netlify
    process.env.RENDER_EXTERNAL_URL, // Render
  ];
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const url = new URL(candidate);
      if (url.protocol === "https:") return url.origin;
    } catch {
      // Ogiltig adress — prova nästa.
    }
  }
  return undefined;
}

async function loadConfig(): Promise<SitecmsConfig> {
  const file = resolve(process.cwd(), "sitecms.config.ts");
  if (!existsSync(file)) throw new Error(\`hittar inte \${file}\`);
  let mod: unknown = await import(pathToFileURL(file).href);
  // tsx (CommonJS) kan slå in default-exporten en extra gång.
  while (mod && typeof mod === "object" && "default" in mod && !("pages" in mod)) {
    mod = (mod as { default: unknown }).default;
  }
  return mod as SitecmsConfig;
}

function fail(message: string): never {
  console.error(\`✖ sitecms-sync: \${message}\`);
  process.exit(1);
}

async function main(): Promise<void> {
  loadEnv();
  // || (inte ??) så att en tom CMS_API_URL också ger standardadressen.
  const apiUrl = (process.env.CMS_API_URL?.trim() || "${trimUrl(apiUrl)}").replace(/\\/+$/, "");
  const apiKey = process.env.CMS_API_KEY?.trim();
  if (!apiKey) {
    const message = "CMS_API_KEY saknas — fälten synkades INTE till sitecms.";
    if (process.argv.includes("--strict")) fail(message);
    console.warn(\`⚠ sitecms-sync: \${message}\`);
    if (process.env.CI) console.warn("  Lägg in CMS_API_KEY i miljövariablerna hos webbhotellet.");
    return;
  }

  const config = await loadConfig();
  const url = \`\${apiUrl}/api/v1/site/schema\`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": apiKey },
    body: JSON.stringify({ ...config, siteUrl: siteUrl() }),
    signal: AbortSignal.timeout(30_000),
  });
  const data = (await res.json().catch(() => null)) as (SyncReport & SyncError) | null;

  if (!res.ok || !data?.ok) {
    console.error(\`✖ sitecms-sync: HTTP \${res.status} från \${url}\`);
    if (data?.error) console.error(\`  \${data.error}\`);
    for (const issue of data?.issues ?? []) {
      const i = issue as { path?: unknown; message?: unknown };
      const line =
        typeof issue === "string"
          ? issue
          : typeof i?.message === "string"
            ? \`\${typeof i.path === "string" ? \`\${i.path}: \` : ""}\${i.message}\`
            : JSON.stringify(issue);
      console.error(\`  - \${line}\`);
    }
    process.exit(1);
  }

  console.log(\`✔ sitecms-sync: \${config.pages.length} sidor synkade\`);
  console.log(\`  skapade: \${data.created.pages} sidor, \${data.created.blocks} block\`);
  console.log(\`  uppdaterade: \${data.updated.pages} sidor, \${data.updated.blocks} block\`);
  if (data.pruned && (data.pruned.pages || data.pruned.blocks)) {
    console.log(\`  borttagna: \${data.pruned.pages ?? 0} sidor, \${data.pruned.blocks ?? 0} block\`);
  }
  if (data.orphans.length > 0) {
    console.log(\`  finns i CMS:et men inte i configen (\${data.orphans.length}):\`);
    for (const o of data.orphans) console.log(\`    - \${o.pageSlug} / \${o.key}\`);
    console.log("  Sätt prune: true i sitecms.config.ts för att ta bort dem.");
  }
  if (data.revalidateUrl === null) {
    console.warn("⚠ sitecms-sync: ingen revalidate-URL är angiven — ändringar syns först efter nästa deploy.");
  }
}

main().catch((err: unknown) => fail(err instanceof Error ? err.message : String(err)));
`;
}

// ---------------------------------------------------------------------------
// package.json (utdrag) för copy-paste-varianten
// ---------------------------------------------------------------------------

export function packageJsonSnippet(): string {
  return `{
  "scripts": {
    "sitecms:sync": "tsx scripts/sitecms-sync.ts",
    "prebuild": "tsx scripts/sitecms-sync.ts"
  }
}`;
}

/** Installation av tsx (dev-beroende i kundsajten — inte i sitecms). */
export const TSX_INSTALL = "npm install --save-dev tsx";

/** Alternativ utan tsx (Node 22.6+). */
export const STRIP_TYPES_COMMAND = "node --experimental-strip-types scripts/sitecms-sync.ts";

// ---------------------------------------------------------------------------
// Användningsexempel och curl
// ---------------------------------------------------------------------------

export function usageSnippet(): string {
  return `// app/page.tsx — exempel (serverkomponent)
import Image from "next/image";
import { block, getContent, image, text } from "@/lib/sitecms";

export default async function Home() {
  const content = await getContent();
  const hero = image(content, "home", "hero.image");

  return (
    <main>
      <h1>{text(content, "home", "hero.title", "Välkommen")}</h1>
      {hero ? <Image src={hero.src} alt={hero.alt} width={1200} height={630} /> : null}
      <div dangerouslySetInnerHTML={{ __html: block(content, "home", "intro.body").html }} />
    </main>
  );
}`;
}

/** Kontrollera nyckeln från terminalen (nyckelbaserad route). */
export function healthCurlSnippet({ apiUrl = DEFAULT_CMS_URL }: { apiUrl?: string } = {}): string {
  return `curl -s -H "x-api-key: $CMS_API_KEY" \\
  ${trimUrl(apiUrl)}${SITE_API_PATH}/health`;
}

/**
 * Skickar en korrekt signerad test-webhook till revalidate-routen (samma som
 * sitecms skickar). Kräver bash och openssl.
 */
export function signedWebhookCurlSnippet({ domain }: Pick<SnippetContext, "domain"> = {}): string {
  return `TS=$(date +%s)
BODY="{\\"event\\":\\"content.updated\\",\\"site\\":\\"${PLACEHOLDER_SITE}\\",\\"timestamp\\":$TS}"
KEY_HASH=$(printf %s "$CMS_API_KEY" | openssl dgst -sha256 | sed 's/^.* //')
SIG=$(printf %s "$TS.$BODY" | openssl dgst -sha256 -hmac "$KEY_HASH" | sed 's/^.* //')

curl -s -X POST ${exampleOrigin(domain)}${REVALIDATE_ROUTE_PATH} \\
  -H "Content-Type: application/json" \\
  -H "x-sitecms-timestamp: $TS" \\
  -H "x-sitecms-signature: v1=$SIG" \\
  -d "$BODY"`;
}

/** Äldre form: hemligheten i bodyn. */
export function revalidateCurlSnippet({ domain }: Pick<SnippetContext, "domain"> = {}): string {
  return `curl -s -X POST ${exampleOrigin(domain)}${REVALIDATE_ROUTE_PATH} \\
  -H "Content-Type: application/json" \\
  -d '{"secret":"'"$CMS_REVALIDATE_SECRET"'"}'`;
}

/** Exempel på webhookens body (det som signeras). */
export function webhookBodyExample(site = PLACEHOLDER_SITE): string {
  return `{ "event": "content.updated", "site": "${site}", "timestamp": 1792560000 }`;
}

/** Föreslagen revalidate-URL för en kundsajt med init / snutten ovan. */
export function suggestedRevalidateUrl(domain?: string | null): string {
  return `${exampleOrigin(domain)}${REVALIDATE_ROUTE_PATH}`;
}

/** Webbhotell med deploy/build hooks — exempel, i bokstavsordning. */
export const DEPLOY_HOOK_HOSTS: readonly { name: string; term: string }[] = [
  { name: "Cloudflare Pages", term: "Deploy hook" },
  { name: "Netlify", term: "Build hook" },
  { name: "Render", term: "Deploy hook" },
  { name: "Vercel", term: "Deploy hook" },
];

// ---------------------------------------------------------------------------
// Live-förhandsgranskning (sitecms-next 0.4, docs/LIVE-PREVIEW.md §4)
// ---------------------------------------------------------------------------

/** Lägsta paketversion med förhandsgranskning. */
export const PREVIEW_MIN_VERSION = "0.4.0";
export const PREVIEW_INSTALL = `npm install sitecms-next@^${PREVIEW_MIN_VERSION}`;
/** Routen på kundsajten som panelens iframe öppnar. */
export const PREVIEW_ROUTE_PATH = "/api/sitecms/preview";

export const PREVIEW_FILES = {
  route: "app/api/sitecms/preview/route.ts",
  layout: "app/layout.tsx",
  nextConfig: "next.config.ts",
} as const;

/** Stegen i korthet — samma ordning i /docs, /llms.txt och på Integration-sidan. */
export const PREVIEW_STEPS: readonly string[] = [
  `Uppgradera paketet: \`${PREVIEW_INSTALL}\`.`,
  `Skapa \`${PREVIEW_FILES.route}\` med en rad: \`export { GET } from "sitecms-next/preview";\`.`,
  `Lägg \`<SitecmsPreview />\` från "sitecms-next/preview" sist i \`<body>\` i \`${PREVIEW_FILES.layout}\`.`,
  `Markera redigerbara element med \`{...editable("sida", "nyckel")}\` från "sitecms-next" — samma sida och nyckel som i ${SNIPPET_FILES.config}.`,
  `Tillåt att panelen bäddar in sajten: \`previewFrameHeaders()\` i \`headers()\` i ${PREVIEW_FILES.nextConfig}, och ta bort \`X-Frame-Options\` om sajten sätter den.`,
];

export function previewRouteSnippet(): string {
  return `export { GET } from "sitecms-next/preview";`;
}

export function previewLayoutSnippet(): string {
  return `// app/layout.tsx
import { SitecmsPreview } from "sitecms-next/preview";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="sv">
      <body>
        {children}
        {/* Renderar ingenting utanför förhandsgranskningen. */}
        <SitecmsPreview />
      </body>
    </html>
  );
}`;
}

export function previewEditableSnippet(): string {
  return `// app/page.tsx
import Image from "next/image";
import { block, editable, getContent, image, text } from "sitecms-next";

export default async function Home() {
  const content = await getContent();
  const hero = image(content, "home", "hero.image");

  return (
    <main>
      {/* data-sitecms="home:hero.title" — klickbar i förhandsgranskningen */}
      <h1 {...editable("home", "hero.title")}>{text(content, "home", "hero.title", "Välkommen")}</h1>
      {hero ? (
        <Image {...editable("home", "hero.image")} src={hero.src} alt={hero.alt} width={1200} height={630} />
      ) : null}
      <div
        {...editable("home", "intro.body")}
        dangerouslySetInnerHTML={{ __html: block(content, "home", "intro.body").html }}
      />
    </main>
  );
}`;
}

export function previewNextConfigSnippet(): string {
  return `// next.config.ts
import type { NextConfig } from "next";
import { previewFrameHeaders } from "sitecms-next/preview";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        // Content-Security-Policy: frame-ancestors 'self' https://sitecms.se https://www.sitecms.se
        // Ta bort X-Frame-Options om sajten sätter den — CSP:n ersätter den.
        headers: previewFrameHeaders(),
      },
    ];
  },
};

export default nextConfig;`;
}

/** Lägsta paketversion med submitQuoteRequest/uploadQuoteAttachment. */
export const QUOTE_MIN_VERSION = "0.5.0";
export const QUOTE_INSTALL = `npm install sitecms-next@^${QUOTE_MIN_VERSION}`;
export const QUOTE_ACTION_FILE = "app/offert/actions.ts";

/** Offertförfrågningar med sitecms-next 0.5: server action med honeypot, tidsfälla, bilagor och fältfel. */
export function npmQuoteSnippet(): string {
  return `// app/offert/actions.ts
"use server";

import { headers } from "next/headers";
import { SitecmsError, hashIp, submitQuoteRequest, uploadQuoteAttachment } from "sitecms-next";

export type OffertResultat =
  | { ok: true; id: string }
  | { ok: false; fel: string; falt?: Record<string, string> };

export async function skickaOffert(formData: FormData): Promise<OffertResultat> {
  // 1. Honeypot: fältet är dolt för människor — ifyllt betyder bot. Låtsas lyckas.
  if (formData.get("webbplats")) return { ok: true, id: "" };

  // 2. Tidsfälla: formuläret renderades med started=Date.now(); under 3 s är en bot.
  const started = Number(formData.get("started") ?? 0);
  if (!started || Date.now() - started < 3_000) return { ok: true, id: "" };

  // 3. ipHash: saltad hash av IP:n, så att sitecms kan rate-limita utan att se adressen.
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const ipHash = await hashIp(ip, process.env.CMS_IP_SALT!);

  try {
    // 4. Bilagor först (jpg/png/webp/heic/pdf, max 10 MB per fil, max 10 st) …
    const filer = formData.getAll("bilder").filter((f): f is File => f instanceof File && f.size > 0);
    const attachments = await Promise.all(filer.map((f) => uploadQuoteAttachment(f, f.name, { ipHash })));

    // 5. … sedan själva förfrågan.
    const { id } = await submitQuoteRequest({
      name: String(formData.get("namn") ?? ""),
      phone: String(formData.get("telefon") ?? ""),
      email: String(formData.get("epost") ?? ""),
      jobType: String(formData.get("typ") ?? ""),
      description: String(formData.get("beskrivning") ?? ""),
      consent: formData.get("samtycke") === "on",
      customerType: (formData.get("kundtyp") as "privat" | "foretag" | null) || null,
      budget: String(formData.get("budget") ?? "") || null,
      rot: formData.get("rot") === "on",
      postalCode: String(formData.get("postnummer") ?? "") || null,
      desiredStart: String(formData.get("start") ?? "") || null,
      source: String(formData.get("kalla") ?? "") || null, // referrer/utm från klienten
      attachments,
      extra: { takyta: String(formData.get("takyta") ?? "") }, // egna fält, visas som tabell i panelen
      ipHash,
    });
    return { ok: true, id };
  } catch (err) {
    if (err instanceof SitecmsError && err.status === 400) {
      // Fältfel på svenska: { phone: "Ange ett svenskt telefonnummer…", … } — mappa till formulärets namn.
      const namn: Record<string, string> = { name: "namn", phone: "telefon", email: "epost", jobType: "typ", description: "beskrivning", consent: "samtycke", postalCode: "postnummer", customerType: "kundtyp", desiredStart: "start" };
      const falt = Object.fromEntries(Object.entries(err.fields).map(([k, v]) => [namn[k] ?? k, v]));
      return { ok: false, fel: "Kontrollera fälten nedan.", falt };
    }
    if (err instanceof SitecmsError && (err.status === 429 || err.status === 413)) {
      return { ok: false, fel: err.message }; // serverns svenska meddelande
    }
    console.error("offert:", err);
    return { ok: false, fel: "Något gick fel. Försök igen eller ring oss." };
  }
}`;
}

/** curl-exempel: ladda upp en bilaga till en offertförfrågan. */
export function quoteAttachmentCurlSnippet({ apiUrl = DEFAULT_CMS_URL }: { apiUrl?: string } = {}): string {
  return `curl -X POST ${trimUrl(apiUrl)}${SITE_API_PATH}/quote-requests/attachments \\
  -H "x-api-key: $CMS_API_KEY" \\
  -F "file=@tomt.jpg" \\
  -F "ipHash=$IP_HASH"`;
}

/** curl-exempel: skicka en offertförfrågan. */
export function quoteRequestCurlSnippet({ apiUrl = DEFAULT_CMS_URL }: { apiUrl?: string } = {}): string {
  return `curl -X POST ${trimUrl(apiUrl)}${SITE_API_PATH}/quote-requests \\
  -H "x-api-key: $CMS_API_KEY" \\
  -H "Content-Type: application/json" \\
  --data @forfragan.json`;
}

// ---------------------------------------------------------------------------
// Trafik (sitecms-next 0.6, docs/SEO-TRAFIK.md §1, §3, §5)
// ---------------------------------------------------------------------------

/** Lägsta paketversion med trafikpixeln. */
export const ANALYTICS_MIN_VERSION = "0.6.0";
export const ANALYTICS_INSTALL = `npm install sitecms-next@^${ANALYTICS_MIN_VERSION}`;
/** Routen på kundsajten som `<SitecmsAnalytics />` skickar sidvisningar till. */
export const ANALYTICS_ROUTE_PATH = "/api/sitecms/events";

export const ANALYTICS_FILES = {
  route: "app/api/sitecms/events/route.ts",
  layout: "app/layout.tsx",
} as const;

/** Stegen i korthet — samma ordning i /docs och /llms.txt. */
export const ANALYTICS_STEPS: readonly string[] = [
  `Uppgradera paketet: \`${ANALYTICS_INSTALL}\` (eller kör \`${INIT_COMMAND}\` igen — den skapar routen).`,
  `Skapa \`${ANALYTICS_FILES.route}\` med en rad: \`export { POST } from "sitecms-next/analytics";\`.`,
  `Lägg \`<SitecmsAnalytics />\` från "sitecms-next/analytics" sist i \`<body>\` i \`${ANALYTICS_FILES.layout}\`.`,
];

export function analyticsRouteSnippet(): string {
  return `export { POST } from "sitecms-next/analytics";`;
}

export function analyticsLayoutSnippet(): string {
  return `// app/layout.tsx
import { SitecmsAnalytics } from "sitecms-next/analytics";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="sv">
      <body>
        {children}
        {/* Renderar ingenting i förhandsgranskningen. Inga cookies. */}
        <SitecmsAnalytics />
      </body>
    </html>
  );
}`;
}

/** Det kundsajtens route skickar vidare till sitecms (server-till-server). */
export function eventsBodyExample(): string {
  return `{
  "events": [
    {
      "p": "/om-oss",
      "r": "https://www.google.com/",
      "q": "utm_source=linkedin&utm_medium=social",
      "ua": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) …",
      "ip": "203.0.113.42",
      "c": "SE"
    }
  ]
}`;
}

/** curl-exempel: skicka en sidvisning direkt till sitecms (normalt gör sitecms-next det). */
export function eventsCurlSnippet({ apiUrl = DEFAULT_CMS_URL }: { apiUrl?: string } = {}): string {
  return `curl -i -X POST ${trimUrl(apiUrl)}${SITE_API_PATH}/events \\
  -H "x-api-key: $CMS_API_KEY" \\
  -H "Content-Type: application/json" \\
  --data '{"events":[{"p":"/om-oss","ua":"Mozilla/5.0 …","ip":"203.0.113.42","c":"SE"}]}'`;
}

// ---------------------------------------------------------------------------
// Fler ramverk (release 1.0): Astro, Nuxt, SvelteKit och ren JavaScript.
// Avskrivna från packages/<paket>/README.md och fixturerna i e2e/fixtures.
// ---------------------------------------------------------------------------

/** astro.config.mjs med integrationen (init lägger in den; så här ser det ut för hand). */
export function astroConfigSnippet(): string {
  return `// astro.config.mjs
import { defineConfig } from "astro/config";
import node from "@astrojs/node";
import sitecms from "sitecms-astro/integration";

// sitecms() lägger till /api/sitecms/revalidate, /events och /preview när det finns en adapter.
export default defineConfig({
  output: "server",
  adapter: node({ mode: "standalone" }),
  integrations: [sitecms()],
});`;
}

/** En Astro-sida som hämtar innehållet i frontmatter. */
export function astroPageSnippet(): string {
  return `---
// src/pages/index.astro
import { getContent, getPosts, text, image, block, seo, editable } from "sitecms-astro";

// { request: Astro } gör att sidan visar osparade ändringar i förhandsgranskningen.
const content = await getContent({ request: Astro });
const hero = image(content, "home", "hero.image");
const posts = (await getPosts()).slice(0, 3);
---
<html lang="sv">
  <head>
    <title>{seo(content, "home")?.title ?? content.site.name}</title>
  </head>
  <body>
    <h1 {...editable("home", "hero.title")}>{text(content, "home", "hero.title", "Välkommen")}</h1>
    {hero && <img {...editable("home", "hero.image")} src={hero.src} alt={hero.alt} />}
    <div {...editable("home", "intro.body")} set:html={block(content, "home", "intro.body").html} />
    <ul>{posts.map((p) => <li><a href={\`/blogg/\${p.slug}\`}>{p.title}</a></li>)}</ul>
  </body>
</html>`;
}

/** nuxt.config.ts med modulen (init lägger in den). */
export function nuxtConfigSnippet(): string {
  return `// nuxt.config.ts
export default defineNuxtConfig({
  modules: ["sitecms-nuxt"],
  sitecms: {
    analytics: true, // cookiefri trafik (standard)
    preview: true, // live-förhandsgranskning (standard)
  },
});`;
}

/** En Nuxt-sida med modulens composables. */
export function nuxtPageSnippet(): string {
  return `<!-- app/pages/index.vue -->
<script setup lang="ts">
import { block, image, text } from "sitecms-nuxt/helpers";

const { data: content } = await useSitecmsContent();
const { data: posts } = await useSitecmsPosts();
const hero = computed(() => (content.value ? image(content.value, "home", "hero.image") : null));
</script>

<template>
  <main v-if="content">
    <h1 v-bind="editable('home', 'hero.title')">{{ text(content, "home", "hero.title", "Välkommen") }}</h1>
    <img v-if="hero" v-bind="editable('home', 'hero.image')" :src="hero.src" :alt="hero.alt" />
    <div v-bind="editable('home', 'intro.body')" v-html="block(content, 'home', 'intro.body').html" />
    <NuxtLink v-for="post in posts" :key="post.slug" :to="\`/posts/\${post.slug}\`">{{ post.title }}</NuxtLink>
  </main>
</template>`;
}

/** src/hooks.server.ts som init skapar (SvelteKit 3; i SvelteKit 2 byts importen av env). */
export function svelteKitHooksSnippet(): string {
  return `// src/hooks.server.ts — SvelteKit 3
import * as env from "$app/env/private";
// SvelteKit 2: import { env } from "$env/dynamic/private";
import { configureSitecms, sitecmsHandle } from "sitecms-sveltekit/server";

configureSitecms({ env });
export const handle = sitecmsHandle;`;
}

/** Endpoints som init skapar under src/routes/api/sitecms/. */
export function svelteKitEndpointsSnippet(): string {
  return `// src/routes/api/sitecms/revalidate/+server.ts
export { revalidate as POST } from "sitecms-sveltekit/server";

// src/routes/api/sitecms/events/+server.ts
export { events as POST } from "sitecms-sveltekit/server";

// src/routes/api/sitecms/preview/+server.ts
export { preview as GET } from "sitecms-sveltekit/server";`;
}

/** load-funktion som hämtar innehållet på servern. */
export function svelteKitLoadSnippet(): string {
  return `// src/routes/+page.server.ts
import { sitecms } from "sitecms-sveltekit/server";

export const load = async (event) => {
  const cms = sitecms(event); // läser CMS_API_KEY; preview-token ur requesten
  return { content: await cms.getContent(), posts: await cms.getPosts() };
};`;
}

/** Sidan som visar innehållet. */
export function svelteKitPageSnippet(): string {
  return `<!-- src/routes/+page.svelte -->
<script lang="ts">
  import { block, editable, image, text } from "sitecms-sveltekit";
  let { data } = $props();
  const hero = $derived(image(data.content, "home", "hero.image"));
</script>

<h1 {...editable("home", "hero.title")}>{text(data.content, "home", "hero.title", "Välkommen")}</h1>
{#if hero}<img {...editable("home", "hero.image")} src={hero.src} alt={hero.alt} />{/if}
{@html block(data.content, "home", "intro.body").html}`;
}

/** Ren JavaScript: ett byggskript med sitecms-js som skriver en HTML-fil. */
export function jsBuildSnippet(): string {
  return `// build.mjs — lokalt: node --env-file=.env.local build.mjs (Node 20.6+)
// Hos webbhotellet finns CMS_API_KEY redan i miljön: node build.mjs
import { mkdir, writeFile } from "node:fs/promises";
import { block, createSitecms, image, seo } from "sitecms-js";

const cms = createSitecms(); // läser CMS_API_KEY (och valfria CMS_API_URL) från process.env
const content = await cms.getContent();
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

const title = block(content, "home", "hero.title").html; // text-block kommer HTML-escapade
const hero = image(content, "home", "hero.image");
const meta = seo(content, "home");

await mkdir("dist", { recursive: true });
await writeFile(
  "dist/index.html",
  \`<!doctype html>
<html lang="sv">
  <head><title>\${esc(meta?.title ?? content.site.name)}</title></head>
  <body>
    <h1>\${title}</h1>
    \${hero ? \`<img src="\${esc(hero.src)}" alt="\${esc(hero.alt)}">\` : ""}
    \${block(content, "home", "intro.body").html}
  </body>
</html>\`,
);`;
}

/**
 * package.json för byggskriptet ovan: init lägger till prebuild. `build` är för webbhotellet
 * (CMS_API_KEY i miljön); lokalt läser `build.mjs` inte .env.local, därför `build:lokalt`.
 */
export function jsPackageJsonSnippet(): string {
  return `{
  "type": "module",
  "scripts": {
    "prebuild": "sitecms-js sync",
    "build": "node build.mjs",
    "build:lokalt": "sitecms-js sync && node --env-file=.env.local build.mjs"
  }
}`;
}

/** sitecms.config.ts med en samling (schemaversion 2). `pkg` = paketet defineConfig importeras från. */
export function collectionsConfigSnippet(pkg = "sitecms-next"): string {
  return `// sitecms.config.ts
import { defineConfig } from "${pkg}";

export default defineConfig({
  pages: [{ slug: "home", title: "Startsida", blocks: [{ key: "hero.title", label: "Rubrik" }] }],
  // Egna innehållstyper. Med collections skickar sync schemaversion 2.
  collections: [
    {
      key: "medarbetare",
      label: "Medarbetare",
      singular: "Medarbetare",
      description: "Visas på /om-oss",
      titleField: "namn",
      slug: true,
      sortable: true,
      fields: [
        { key: "namn", type: "text", label: "Namn", required: true, maxLength: 80 },
        { key: "roll", type: "select", label: "Roll", options: ["Snickare", { value: "el", label: "Elektriker" }] },
        { key: "bild", type: "image", label: "Porträtt" },
        { key: "bio", type: "richtext", label: "Om mig" },
        { key: "timpris", type: "number", label: "Timpris", min: 0, integer: true },
        { key: "aktiv", type: "boolean", label: "Visas på sajten" },
      ],
    },
  ],
});`;
}

/** Läsa poster i en samling med sitecms-next (serverkomponent). */
export function entriesUsageSnippet(): string {
  return `// app/om-oss/page.tsx — en serverkomponent
import { getEntries } from "sitecms-next";

type Medarbetare = {
  namn: string | null;
  roll: string | null;
  bild: { value: string; alt: string | null } | null;
  bio: { value: string; html: string } | null;
};

export default async function OmOss() {
  // Publicerade poster i samlingens ordning (limit 1–200, standard 100).
  const team = await getEntries<Medarbetare>("medarbetare", { limit: 50 });
  return (
    <ul>
      {team.map((person) => (
        <li key={person.id}>
          <h2>{person.title}</h2>
          {person.data.bild ? <img src={person.data.bild.value} alt={person.data.bild.alt ?? ""} /> : null}
          {person.data.bio ? <div dangerouslySetInnerHTML={{ __html: person.data.bio.html }} /> : null}
        </li>
      ))}
    </ul>
  );
}`;
}

/** Ett språk med sitecms-next: per anrop, eller för hela klienten med createSitecms({ locale }). */
export function localeUsageSnippet(): string {
  return `// app/[lang]/page.tsx — routing och hreflang sköter du själv
import { getContent, getEntries, text } from "sitecms-next";

export default async function Home({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const content = await getContent({ locale: lang }); // ?locale=en
  const team = await getEntries("medarbetare", { locale: lang });
  return (
    <main lang={content.locale}>
      <h1>{text(content, "home", "hero.title")}</h1>
      <p>{team.length} medarbetare</p>
    </main>
  );
}

// Alla anrop på samma språk: const cms = createSitecms({ locale: "en" });`;
}
