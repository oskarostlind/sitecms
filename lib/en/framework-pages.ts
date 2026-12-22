import { PLANS, TRIAL_DAYS, TRIAL_MAX_SITES } from "../billing/plans";
import type { ContentPage, GuideBlock, GuideFaq, RelatedLink } from "../pages/types";
import { SCHEMA_LIMITS } from "../schema-validate";
import { COLLECTION_FIELD_TYPE_KEYS, FRAMEWORKS, LIMITS, NEXT_MIN_VERSION, RELEASE_DATE } from "../site-facts";
import { EN_AFTER_TRIAL, EN_FRAMEWORK_REQUIRES, EN_PRICE_NOTE, enPlanSummary, sek } from "./facts";

/**
 * Engelska ramverkssidor: /en/nextjs-cms, /en/astro-cms, /en/nuxt-cms och
 * /en/sveltekit-cms ("headless CMS for X sites where the client edits the
 * content"). Par mot /basta-cms-for-<ramverk>. Varje påstående om paketen är
 * kontrollerat mot packages/<paket>/README.md, package.json (bin, peer,
 * engines) och docs/RELEASE-1.0.md. Siffror kommer ur lib/site-facts.ts.
 */

type Key = "nextjs" | "astro" | "nuxt" | "sveltekit";

const fw = (key: Key) => {
  const f = FRAMEWORKS.find((x) => x.key === key);
  if (!f) throw new Error(`FRAMEWORKS saknar ${key}`);
  return f;
};

const NEXT = fw("nextjs");
const ASTRO = fw("astro");
const NUXT = fw("nuxt");
const SVELTEKIT = fw("sveltekit");

const entries = LIMITS.entries.toLocaleString("en-US");

const cta = {
  title: "Try it on a real site",
  text: `${TRIAL_DAYS} days, every feature and no card. Connect a site with one command and invite the customer. The panel is in Swedish.`,
  primary: { href: "/signup?lang=en", label: `Try free for ${TRIAL_DAYS} days` },
  secondary: { href: "/en/pricing", label: "See pricing" },
};

/** Högt upp på varje sida: panelen är på svenska, vem som behöver kunna svenska. */
function swedishPanel(pkg: string): GuideBlock {
  return {
    type: "warning",
    title: "The editing panel is in Swedish",
    text: `There is no English interface. Menus, buttons, the emails sitecms sends and support are in Swedish, so the person who edits the content should be comfortable reading Swedish. The developer does not need Swedish: the code, the API and these English pages are enough, although the messages from the \`${pkg}\` CLI and most of its README are in Swedish. The field labels and help texts the editor sees come from your \`sitecms.config.ts\`, so you choose their wording.`,
  };
}

function fitsList(name: string): GuideBlock[] {
  return [
    {
      type: "ul",
      items: [
        `**It fits** a small business site made with ${name}, where the client changes text, images, news, services, prices and simple lists (team members, case studies, opening hours) without calling you.`,
        "**It fits** developers and agencies who want a hosted panel instead of running a CMS per client, at a fixed monthly price by number of sites and with unlimited editors.",
        "**It fits** when the editor reads Swedish, and the site may still publish content in up to " + LIMITS.locales + " languages.",
      ],
    },
    {
      type: "ul",
      items: [
        "**It does not fit** when the editor needs an English panel.",
        "**It does not fit** when the content needs relations between content types, a GraphQL API, a visual page builder or more than " +
          `${LIMITS.collections} content types, ${LIMITS.fields} fields per type or ${entries} entries per type.`,
        "**It does not fit** when the CMS must run on your own server: sitecms is a hosted service only.",
      ],
    },
  ];
}

function limitsSection(extra: string): { id: string; heading: string; blocks: GuideBlock[] } {
  return {
    id: "limits",
    heading: "What are the limits?",
    blocks: [
      {
        type: "table",
        caption: "Read from the code. The limits are the same in every plan.",
        head: ["What", "Limit"],
        rows: [
          ["Pages per site", String(SCHEMA_LIMITS.pages)],
          ["Custom content types (collections) per site", String(LIMITS.collections)],
          ["Fields per content type", String(LIMITS.fields)],
          ["Entries per content type", entries],
          ["Entries per API request", "1 to 200 (default 100), paged with `offset`"],
          ["Languages per site", String(LIMITS.locales)],
          ["Custom roles per site", `${LIMITS.roles}, built from ${LIMITS.permissions} permissions`],
          ["Version history", `The ${LIMITS.revisionCount} latest versions of each item, plus every version from the last ${LIMITS.revisionDays} days`],
          ["Scheduled publishing", "2 minutes to 1 year ahead, published at the chosen time"],
          ["Posts and editors", "No limit"],
        ],
      },
      {
        type: "ul",
        items: [
          `Field types in custom content types: ${COLLECTION_FIELD_TYPE_KEYS.map((k) => `\`${k}\``).join(", ")}. There are no relations between content types and no GraphQL API.`,
          "Only pages can be previewed on your site. Posts and entries in custom content types cannot: their drafts are visible in the panel only.",
          "Routing, the language switcher and hreflang tags for a multilingual site are yours to build. sitecms delivers the content per language with `?locale=`.",
          extra,
        ],
      },
    ],
  };
}

function pricingSection(): { id: string; heading: string; blocks: GuideBlock[] } {
  return {
    id: "pricing",
    heading: "What does it cost?",
    blocks: [
      {
        type: "table",
        caption: EN_PRICE_NOTE,
        head: ["Plan", "Sites", "Per month", "Per year"],
        rows: PLANS.map((p) => [p.name, String(p.maxSites), sek(p.monthly), sek(p.yearly)]),
      },
      {
        type: "p",
        text: `The price is per account, by number of sites. Every feature, every framework package and every limit above is the same in every plan, and editors cost nothing extra. The first ${TRIAL_DAYS} days are free with up to ${TRIAL_MAX_SITES} sites and no card. ${EN_AFTER_TRIAL} More on the [pricing page](/en/pricing).`,
      },
    ],
  };
}

const costFaq: GuideFaq = {
  q: "What does it cost?",
  a: `${enPlanSummary()}. ${EN_PRICE_NOTE} The first ${TRIAL_DAYS} days are free and need no card.`,
};

const swedishFaq: GuideFaq = {
  q: "Does my client need to understand Swedish?",
  a: "Yes, the person who edits should be comfortable reading Swedish, because the panel, the emails and support are only in Swedish. You as the developer do not need Swedish to integrate, and the field labels the editor sees are the ones you write in `sitecms.config.ts`.",
};

function related(): RelatedLink[] {
  return [
    { href: "/en/features", label: "Every feature", note: "Drafts, scheduling, history, languages, content types and roles, with limits." },
    { href: "/en/frameworks", label: "All frameworks", note: "Five packages, versions and requirements side by side." },
    { href: "/en/docs", label: "Documentation", note: "Config, content, collections, ?locale=, drafts, preview and the REST API." },
    { href: "/en/pricing", label: "Pricing" },
    { href: "/en/compare", label: "Compare with other CMSs", note: "Including when another CMS fits better." },
  ];
}

const sources = (pkg: string) => [
  { title: `${pkg} on npm`, url: `https://www.npmjs.com/package/${pkg}` },
  { title: `${pkg} README (mostly in Swedish)`, url: `https://www.npmjs.com/package/${pkg}#readme` },
];

// ---------------------------------------------------------------------------
// Astro
// ---------------------------------------------------------------------------

export const EN_ASTRO_CMS: ContentPage = {
  slug: "en/astro-cms",
  lang: "en",
  pair: { sv: "/basta-cms-for-astro", en: "/en/astro-cms" },
  title: "Headless CMS for Astro sites clients can edit",
  h1: "A headless CMS for Astro sites where the client edits the content",
  description:
    "sitecms-astro connects an Astro 5+ site to a hosted headless CMS with one command. Your client edits text, images, posts and prices. The panel is in Swedish.",
  eyebrow: "sitecms for Astro",
  schema: "Article",
  answer: `sitecms is a hosted headless CMS where your client edits text, images, posts and prices on an Astro site in a ready-made panel. Run \`${ASTRO.init}\`, read content with \`getContent()\` in the frontmatter, and the integration adds the webhook, preview and analytics routes. It needs ${EN_FRAMEWORK_REQUIRES.astro}. The panel is in Swedish.`,
  published: RELEASE_DATE,
  modified: RELEASE_DATE,
  sections: [
    {
      id: "who-for",
      heading: "Who is sitecms for Astro for, and who is it not for?",
      blocks: [swedishPanel(ASTRO.pkg), ...fitsList("Astro")],
    },
    {
      id: "quick-start",
      heading: "How do I connect an Astro site?",
      blocks: [
        {
          type: "ol",
          items: [
            "Create an account and a site in the panel and copy the API key from the site's Integration page.",
            `Run \`${ASTRO.init}\` in the project root, where \`package.json\` is, and paste the key (or pass it: \`${ASTRO.init} <key>\`).`,
            "Read content in the frontmatter of a page, as below. Mark editable elements with `editable(page, key)` if you want click-to-edit in the live preview.",
            "Add `CMS_API_KEY` as an environment variable where the site is hosted, and deploy.",
            "Invite the client by email as an editor.",
          ],
        },
        { type: "code", lang: "bash", code: ASTRO.init },
        {
          type: "code",
          lang: "astro",
          filename: "src/pages/index.astro",
          code: `---
import { getContent, getPosts, text, image, editable } from "sitecms-astro";

// { request: Astro } lets the page show unsaved changes in the panel's live preview.
const content = await getContent({ request: Astro });
const hero = image(content, "home", "hero.image");
const posts = (await getPosts()).slice(0, 3);
---
<h1 {...editable("home", "hero.title")}>{text(content, "home", "hero.title", "Welcome")}</h1>
{hero && <img src={hero.src} alt={hero.alt} />}
<ul>{posts.map((p) => <li><a href={\`/news/\${p.slug}\`}>{p.title}</a></li>)}</ul>`,
        },
        {
          type: "p",
          text: "The init command checks the key against sitecms before it writes anything. It saves `CMS_API_KEY` in `.env.local` (and makes sure `.gitignore` covers it), installs the package, adds `sitecms()` to `integrations` in `astro.config`, creates `sitecms.config.ts` and adds `\"prebuild\": \"sitecms-astro sync\"` to `package.json`. The routes are added by the integration, so nothing is written into `src/pages`. It can be run again and never overwrites `sitecms.config`.",
        },
        {
          type: "p",
          text: "Call the client in the frontmatter, in an endpoint or in middleware, never in a client `<script>`: the API key must stay on the server. The full walkthrough, including the config format and collections, is in the [documentation](/en/docs#astro).",
        },
      ],
    },
    {
      id: "what-you-get",
      heading: "What does sitecms-astro give you?",
      blocks: [
        {
          type: "table",
          head: ["What", "In sitecms-astro", "Good to know"],
          rows: [
            ["Page content", "`getContent()` with the helpers `text`, `image`, `block` and `seo`", "Fields are declared in `sitecms.config.ts` and synced before each build."],
            ["Posts", "`getPosts()` and `getPost(slug)`", "Published posts only. `getPost` returns `null` for a missing post."],
            ["Custom content types", "`getCollections()`, `getEntries(key)` and `getEntry(key, slugOrId)`", "Not the same thing as Astro content collections. Published entries only."],
            ["Languages", "`getContent({ locale: \"en\" })` or `createSitecms({ locale })`", "A missing translation falls back to the default language."],
            ["Revalidate webhook", "`POST /api/sitecms/revalidate`, added by the integration when the site has an adapter", "Signed. Clears the optional memory cache and calls a deploy hook if `SITECMS_DEPLOY_HOOK_URL` is set."],
            ["Live preview", "`GET /api/sitecms/preview`, middleware and `editable()`", "Pages that render on request only, and pages only, not posts or entries."],
            ["Visitor statistics", "`POST /api/sitecms/events` and a small script on every page", "No cookies. Needs an adapter, because the route renders on request."],
            ["Quote requests", "`submitQuoteRequest()` and `uploadQuoteAttachment()`", "From an endpoint that renders on request."],
            ["CLI", "`sitecms-astro init`, `sync`, `check`, `doctor`, `pull`", "`doctor` also checks the integration, the adapter, `output` and the deploy hook."],
          ],
        },
      ],
    },
    {
      id: "static-or-server",
      heading: "Does it work with a static Astro site?",
      blocks: [
        {
          type: "p",
          text: "Yes. Astro builds statically by default and sitecms can read content at build time. Three things need pages or routes that render on request, which means an adapter: live preview, visitor statistics and refreshing the site without a rebuild. Without an adapter the integration adds no routes and says so in the build log.",
        },
        {
          type: "table",
          head: ["", "Static, no adapter", "`output: \"static\"` with an adapter", "`output: \"server\"` with an adapter"],
          rows: [
            ["Content is fetched", "At build time", "At build time, or per request on pages with `prerender = false`", "On every request"],
            ["The client saves, or publishes on a site with draft mode", "Paste a deploy hook from your host as the revalidate URL in the panel, and the site is rebuilt", "The revalidate route calls your deploy hook (`SITECMS_DEPLOY_HOOK_URL`)", "Shows on the next request, or once the revalidate route has cleared the memory cache if you turned it on"],
            ["Live preview", "No", "Only pages with `prerender = false`", "Yes"],
            ["Visitor statistics", "No", "Yes", "Yes"],
          ],
        },
        {
          type: "p",
          text: "The package README lists builds and smoke tests against Astro 5, 6 and 7 with the Node adapter. The Vercel and Netlify adapters have not been run in those tests; the routes are ordinary Astro endpoints and middleware.",
        },
      ],
    },
    limitsSection(`\`${ASTRO.pkg}\` is version ${ASTRO.version}, released with sitecms 1.0, so expect changes. \`sitecms-next\` is at ${NEXT.version}.`),
    pricingSection(),
  ],
  faq: [
    {
      q: "Does sitecms work with a static Astro site?",
      a: "Yes, for reading content at build time. To update the site when the client saves or publishes, paste a deploy hook URL from your host as the revalidate URL in the panel, and the site is rebuilt. Live preview and visitor statistics need an adapter so that pages and routes render on request.",
    },
    {
      q: "Which Astro versions are supported?",
      a: `${EN_FRAMEWORK_REQUIRES.astro} (the peer dependency is \`astro >= 5.0.0\`), on Node ${ASTRO.node} or later. Astro itself may need a newer Node.`,
    },
    {
      q: "Are sitecms collections the same as Astro content collections?",
      a: `No. sitecms collections are custom content types that you declare under \`collections\` in \`sitecms.config.ts\` and that the client edits in the panel, up to ${LIMITS.collections} per site. You read them with \`getEntries(key)\` and \`getEntry(key, slugOrId)\`. Astro content collections are files in your repository.`,
    },
    swedishFaq,
    {
      q: "Can the client preview a post before publishing it?",
      a: "Not on your site. Live preview works for pages that render on request. Drafts of posts and entries in custom content types are visible in the panel only.",
    },
    costFaq,
  ],
  sources: sources(ASTRO.pkg),
  related: related(),
  cta,
};

// ---------------------------------------------------------------------------
// Nuxt
// ---------------------------------------------------------------------------

export const EN_NUXT_CMS: ContentPage = {
  slug: "en/nuxt-cms",
  lang: "en",
  pair: { sv: "/basta-cms-for-nuxt", en: "/en/nuxt-cms" },
  title: "Headless CMS for Nuxt sites clients can edit",
  h1: "A headless CMS for Nuxt sites where the client edits the content",
  description:
    "sitecms-nuxt is a Nuxt 4 module for a hosted headless CMS: composables for content, posts and collections, live preview and a revalidate webhook. Swedish panel.",
  eyebrow: "sitecms for Nuxt",
  schema: "Article",
  answer: `sitecms is a hosted headless CMS where your client edits text, images, posts and prices on a Nuxt site in a ready-made panel. \`${NUXT.init}\` adds a Nuxt module with composables such as \`useSitecmsContent()\`, a signed revalidate webhook and live preview. It needs ${EN_FRAMEWORK_REQUIRES.nuxt}, not Nuxt 3. The panel is in Swedish.`,
  published: RELEASE_DATE,
  modified: RELEASE_DATE,
  sections: [
    {
      id: "who-for",
      heading: "Who is sitecms for Nuxt for, and who is it not for?",
      blocks: [swedishPanel(NUXT.pkg), ...fitsList("Nuxt 4")],
    },
    {
      id: "quick-start",
      heading: "How do I connect a Nuxt site?",
      blocks: [
        {
          type: "ol",
          items: [
            "Create an account and a site in the panel and copy the API key from the site's Integration page.",
            `Run \`${NUXT.init}\` in the project root and paste the key (or pass it: \`${NUXT.init} <key>\`).`,
            "Read content with the composables, as below.",
            "Add `CMS_API_KEY` as an environment variable where the site is hosted, and deploy.",
            "Invite the client by email as an editor.",
          ],
        },
        { type: "code", lang: "bash", code: NUXT.init },
        {
          type: "code",
          lang: "vue",
          filename: "pages/index.vue",
          code: `<script setup lang="ts">
import { text } from "sitecms-nuxt/helpers";

const { data: content } = await useSitecmsContent();
const { data: posts } = await useSitecmsPosts();
</script>

<template>
  <main v-if="content">
    <h1 v-bind="editable('home', 'hero.title')">{{ text(content, "home", "hero.title", "Welcome") }}</h1>
    <NuxtLink v-for="post in posts" :key="post.slug" :to="\`/news/\${post.slug}\`">{{ post.title }}</NuxtLink>
  </main>
</template>`,
        },
        {
          type: "p",
          text: "The init command checks the key first, saves `CMS_API_KEY` in `.env` (Nuxt reads `.env`, not `.env.local`) and makes sure `.gitignore` covers it, installs the package, adds `sitecms-nuxt` to `modules` in `nuxt.config.ts`, creates `sitecms.config.ts`, and adds both `prebuild` and `pregenerate` scripts that run `sitecms-nuxt sync`, because `nuxt generate` does not run `prebuild`. The module adds its routes itself, so there are no files to create.",
        },
        {
          type: "p",
          text: "The composables fetch through the module's own server route, so the API key never reaches the browser. The helpers (`text`, `image`, `block`, `seo`) are imported from `sitecms-nuxt/helpers`, and `editable` is auto-imported in templates. More in the [documentation](/en/docs#nuxt).",
        },
      ],
    },
    {
      id: "what-you-get",
      heading: "What does sitecms-nuxt give you?",
      blocks: [
        {
          type: "table",
          head: ["What", "In sitecms-nuxt", "Good to know"],
          rows: [
            ["Page content", "`useSitecmsContent()` with the helpers from `sitecms-nuxt/helpers`", "Rendered on the server and sent along in the payload."],
            ["Posts", "`useSitecmsPosts()` and `useSitecmsPost(slug)`", "Published posts only. A missing post gives `null`, so the page decides on the 404."],
            ["Custom content types", "`useSitecmsEntries(key)` and `useSitecmsEntry(key, slug)`", "Published entries only, with `limit` and `offset`."],
            ["Languages", "`useSitecmsContent({ locale: \"en\" })`, same option on every composable", "Sent only when set. A missing translation falls back to the default language."],
            ["Server code", "`useSitecms(event)` in `server/`, auto-imported", "The full client, including quote requests. `purgeSitecmsCache()` clears the caches by hand."],
            ["Revalidate webhook", "`POST /api/sitecms/revalidate`, added by the module", "Signed. Clears the Nitro caches: composables, route rules, cached handlers and functions."],
            ["Live preview", "`GET /api/sitecms/preview`, a client plugin and `frame-ancestors` headers", "Needs a server (SSR or hybrid). Applies to `useSitecmsContent()`; posts and entries show published content."],
            ["Visitor statistics", "`POST /api/sitecms/events` and a client plugin", "On by default. No cookies. Needs a server."],
            ["CLI", "`sitecms-nuxt init`, `sync`, `check`, `doctor`, `pull`", "Without a key, `sync` skips with a warning in the build log; `--strict` fails the build instead."],
          ],
        },
      ],
    },
    {
      id: "caching",
      heading: "How does the site update when the client saves or publishes?",
      blocks: [
        {
          type: "p",
          text: "sitecms calls the signed revalidate route, and a verified call clears the Nitro caches, so the next visit renders fresh content. Content from the composables is cached for 60 seconds by default (`cacheSeconds`, always 0 in `nuxt dev`).",
        },
        {
          type: "table",
          head: ["", "SSR or hybrid (`nuxt build`)", "Fully static (`nuxt generate`)"],
          rows: [
            ["Composables", "Rendered on the server, cached for `cacheSeconds`", "Prerendered at build time, sent along in the payload"],
            ["Update after a save or publish", "The revalidate route clears the cache, and calls a deploy hook if `SITECMS_DEPLOY_HOOK_URL` is set", "Paste a deploy hook URL as the revalidate URL in the panel, and the site is rebuilt"],
            ["Live preview", "Yes", "No (turned off automatically)"],
            ["Visitor statistics", "Yes", "No (turned off automatically)"],
          ],
        },
        {
          type: "warning",
          title: "Serverless and several instances",
          text: "Nitro's cache lives in memory per instance by default, so the webhook only clears the instance that receives it. With several instances or a serverless preset, choose shared storage for Nitro's cache, or another instance can show old content for up to `cacheSeconds` (or your `swr` time). `isr` route rules on Vercel and Netlify cache the page in the CDN, which the webhook does not reach, and live preview does not work on those routes.",
        },
      ],
    },
    limitsSection(`\`${NUXT.pkg}\` is version ${NUXT.version}, released with sitecms 1.0, so expect changes. Nuxt 3 is not supported. Node ${NUXT.node} or later is required (on Node 22, 22.12 or later).`),
    pricingSection(),
  ],
  faq: [
    {
      q: "Does sitecms-nuxt work with Nuxt 3?",
      a: "No. The module needs Nuxt 4. Nuxt 3 has not been tested and is not declared as supported.",
    },
    {
      q: "Does it work with nuxt generate?",
      a: "Yes. The content is prerendered at build time, and init adds a `pregenerate` script so that the fields are synced first. To update the site when the client saves or publishes, paste a deploy hook URL as the revalidate URL in the panel. Live preview and visitor statistics need a server and are turned off on a fully static site.",
    },
    {
      q: "Why does a change sometimes take a minute to show?",
      a: "Content from the composables is cached in Nitro for 60 seconds by default. The webhook clears the cache, but only on the instance that receives it. On serverless or with several instances, use shared storage for the cache or lower `cacheSeconds`.",
    },
    {
      q: "Does the API key reach the browser?",
      a: "No. The module keeps the key in private runtime config and reads it on the server at runtime. The composables go through the module's own server route.",
    },
    swedishFaq,
    costFaq,
  ],
  sources: sources(NUXT.pkg),
  related: related(),
  cta,
};

// ---------------------------------------------------------------------------
// SvelteKit
// ---------------------------------------------------------------------------

export const EN_SVELTEKIT_CMS: ContentPage = {
  slug: "en/sveltekit-cms",
  lang: "en",
  pair: { sv: "/basta-cms-for-sveltekit", en: "/en/sveltekit-cms" },
  title: "Headless CMS for SvelteKit sites clients can edit",
  h1: "A headless CMS for SvelteKit sites where the client edits the content",
  description:
    "sitecms-sveltekit connects SvelteKit 2 or 3 to a hosted headless CMS: one command, a typed client for load functions, endpoints and live preview. Swedish panel.",
  eyebrow: "sitecms for SvelteKit",
  schema: "Article",
  answer: `sitecms is a hosted headless CMS where your client edits text, images, posts and prices on a SvelteKit site in a ready-made panel. Run \`${SVELTEKIT.init}\`, read content with \`sitecms(event)\` in a server \`load\`, and the created endpoints handle the webhook, preview and analytics. It needs ${EN_FRAMEWORK_REQUIRES.sveltekit}. The panel is in Swedish.`,
  published: RELEASE_DATE,
  modified: RELEASE_DATE,
  sections: [
    {
      id: "who-for",
      heading: "Who is sitecms for SvelteKit for, and who is it not for?",
      blocks: [swedishPanel(SVELTEKIT.pkg), ...fitsList("SvelteKit")],
    },
    {
      id: "quick-start",
      heading: "How do I connect a SvelteKit site?",
      blocks: [
        {
          type: "ol",
          items: [
            "Create an account and a site in the panel and copy the API key from the site's Integration page.",
            `Run \`${SVELTEKIT.init}\` in the project root and paste the key (or pass it: \`${SVELTEKIT.init} <key>\`).`,
            "Read content in a server load function and render it, as below.",
            "For live preview and visitor statistics, add the layout data and the two components shown further down. Init prints these steps but never changes your layout.",
            "Add `CMS_API_KEY` as an environment variable where the site is hosted, deploy, and invite the client by email as an editor.",
          ],
        },
        { type: "code", lang: "bash", code: SVELTEKIT.init },
        {
          type: "code",
          lang: "ts",
          filename: "src/routes/+page.server.ts",
          code: `import { sitecms } from "sitecms-sveltekit/server";

export const load = async (event) => {
  const cms = sitecms(event); // reads CMS_API_KEY, takes the preview token from the request
  return { content: await cms.getContent(), posts: await cms.getPosts() };
};`,
        },
        {
          type: "code",
          lang: "svelte",
          filename: "src/routes/+page.svelte",
          code: `<script lang="ts">
  import { editable, text } from "sitecms-sveltekit";
  let { data } = $props();
</script>

<h1 {...editable("home", "hero.title")}>{text(data.content, "home", "hero.title", "Welcome")}</h1>`,
        },
        {
          type: "p",
          text: "The init command checks the key first, saves `CMS_API_KEY` in `.env.local` (and makes sure `.gitignore` covers it), installs the package, and creates three small endpoints under `src/routes/api/sitecms/` (revalidate, events, preview), `src/hooks.server.ts` with `sitecmsHandle` and, in SvelteKit 3, `src/env.ts` that declares the variables. It also creates `sitecms.config.ts` and adds the `prebuild` sync. Existing files are never overwritten; if `hooks.server` exists without `sitecmsHandle`, init prints what to add.",
        },
        {
          type: "code",
          lang: "svelte",
          filename: "src/routes/+layout.svelte",
          code: `<script lang="ts">
  import { SitecmsPreview } from "sitecms-sveltekit/preview";
  import { SitecmsAnalytics } from "sitecms-sveltekit/analytics";
  let { data, children } = $props();
</script>

{@render children()}
<SitecmsPreview preview={data.sitecmsPreview} />
<SitecmsAnalytics disabled={!!data.sitecmsPreview} />`,
        },
        {
          type: "p",
          text: "The layout data comes from `src/routes/+layout.server.ts`: `export const load = (event) => sitecmsLayoutData(event);`, imported from `sitecms-sveltekit/server`. Everything that calls `sitecms(event)` belongs in server code, so the key never reaches the browser. More in the [documentation](/en/docs#sveltekit).",
        },
      ],
    },
    {
      id: "what-you-get",
      heading: "What does sitecms-sveltekit give you?",
      blocks: [
        {
          type: "table",
          head: ["What", "In sitecms-sveltekit", "Good to know"],
          rows: [
            ["Page content", "`sitecms(event).getContent()` with the helpers `text`, `image`, `block` and `seo`", "The helpers come from `sitecms-sveltekit` and can be imported anywhere."],
            ["Posts", "`getPosts()` and `getPost(slug)`", "Published posts only. `getPost` returns `null` for a missing post."],
            ["Custom content types", "`getEntries(key)` and `getEntry(key, slugOrId)`", "Published entries only."],
            ["Languages", "`sitecms(event, { locale: \"en\" })` or per call", "On a prerendered page, take the language from a route parameter, not from `url.searchParams`."],
            ["Revalidate webhook", "`src/routes/api/sitecms/revalidate/+server.ts`", "Signed. Runs your `onRevalidate`, a Vercel ISR bypass or a deploy hook if configured."],
            ["Live preview", "The preview endpoint, `sitecmsHandle` and `<SitecmsPreview />`", "Pages that render on request only, and pages only, not posts or entries."],
            ["Visitor statistics", "The events endpoint and `<SitecmsAnalytics />`", "No cookies, no local storage."],
            ["Quote requests", "`submitQuoteRequest()` on the client from `sitecms(event)`", "In server code, such as a form action."],
            ["CLI", "`sitecms-sveltekit init`, `sync`, `check`, `doctor`, `pull`", "`sync` never breaks a build: without a key it skips with a warning."],
          ],
        },
      ],
    },
    {
      id: "adapters",
      heading: "How does the site update on each adapter?",
      blocks: [
        {
          type: "table",
          head: ["You run", "When the client saves or publishes"],
          rows: [
            ["adapter-node, SSR without a cache", "The next request shows the change. Nothing to configure."],
            ["Prerendered pages (`prerender = true`) on a site with a server", "Baked in at build time. Set `SITECMS_DEPLOY_HOOK_URL` and the revalidate endpoint triggers a rebuild."],
            ["adapter-static", "No endpoint can receive the webhook. Paste a deploy hook URL as the revalidate URL in the panel."],
            ["adapter-vercel with ISR", "Set `SITECMS_ISR_BYPASS_TOKEN` and `SITECMS_ISR_PATHS`, and the revalidate endpoint asks Vercel to rebuild those paths."],
            ["adapter-netlify", "No built-in ISR. If you cache with Netlify cache tags, purge them in `onRevalidate`."],
            ["adapter-cloudflare", "Not tested. Pass `env` explicitly, because `process.env` is not always there."],
          ],
        },
        {
          type: "p",
          text: "The Vercel and Netlify recipes follow those platforms' documentation but have not been run against a real deployment in the package's tests. The README lists tests with SvelteKit 3.4 and 2.70 on adapter-node.",
        },
      ],
    },
    limitsSection(`\`${SVELTEKIT.pkg}\` is version ${SVELTEKIT.version}, released with sitecms 1.0, so expect changes. The package and its CLI run on Node ${SVELTEKIT.node} or later; SvelteKit 3 itself needs Node 22.17 or later.`),
    pricingSection(),
  ],
  faq: [
    {
      q: "Does it work with SvelteKit 2 and SvelteKit 3?",
      a: "Yes. The peer dependencies are `@sveltejs/kit` 2 or 3 and `svelte` 5. In SvelteKit 3, init also creates `src/env.ts`, which declares `CMS_API_KEY` and `CMS_API_URL`.",
    },
    {
      q: "Does it work with prerendered pages?",
      a: "Yes, the content is fetched at build time. A prerendered page changes only with the next build, so set `SITECMS_DEPLOY_HOOK_URL` (or, on adapter-static, paste the deploy hook as the revalidate URL). Live preview needs pages that render on request.",
    },
    {
      q: "Does init change my layout?",
      a: "No. It creates the endpoints, `hooks.server.ts`, `sitecms.config.ts` and, in SvelteKit 3, `src/env.ts` if they are missing, and prints the steps for the layout. You add the layout data and the preview and analytics components yourself.",
    },
    swedishFaq,
    {
      q: "Can the client preview a post before publishing it?",
      a: "Not on your site. Live preview works for pages that render on request. Drafts of posts and entries in custom content types are visible in the panel only.",
    },
    costFaq,
  ],
  sources: sources(SVELTEKIT.pkg),
  related: related(),
  cta,
};

// ---------------------------------------------------------------------------
// Next.js
// ---------------------------------------------------------------------------

export const EN_NEXTJS_CMS: ContentPage = {
  slug: "en/nextjs-cms",
  lang: "en",
  pair: { sv: "/basta-cms-for-nextjs", en: "/en/nextjs-cms" },
  title: "Headless CMS for Next.js that clients can edit",
  h1: "A headless CMS for Next.js where the client edits the content",
  description:
    "sitecms-next connects a Next.js App Router site to a hosted headless CMS with one command: typed client, cache-tag revalidation and live preview. Swedish panel.",
  eyebrow: "sitecms for Next.js",
  schema: "Article",
  answer: `sitecms is a hosted headless CMS where your client edits text, images, posts and prices on a Next.js site in a ready-made panel. Run \`${NEXT.init}\`, read content with \`getContent()\` in server components, and a signed webhook clears the cache when the client saves or publishes. It needs Next.js ${NEXT_MIN_VERSION}+ with the App Router. The panel is in Swedish.`,
  published: RELEASE_DATE,
  modified: RELEASE_DATE,
  sections: [
    {
      id: "who-for",
      heading: "Who is sitecms for Next.js for, and who is it not for?",
      blocks: [swedishPanel(NEXT.pkg), ...fitsList("Next.js")],
    },
    {
      id: "quick-start",
      heading: "How do I connect a Next.js site?",
      blocks: [
        {
          type: "ol",
          items: [
            "Create an account and a site in the panel and copy the API key from the site's Integration page.",
            `Run \`${NEXT.init}\` in the project root and paste the key (or pass it: \`${NEXT.init} <key>\`).`,
            "Read content in a server component, as below.",
            "For live preview and visitor statistics, add `<SitecmsPreview />` and `<SitecmsAnalytics />` last in `<body>` in `app/layout.tsx`, and allow the panel to embed the site in `next.config`. Init prints these steps but never changes those files.",
            "Add `CMS_API_KEY` as an environment variable where the site is hosted, deploy, and invite the client by email as an editor.",
          ],
        },
        { type: "code", lang: "bash", code: NEXT.init },
        {
          type: "code",
          lang: "tsx",
          filename: "app/page.tsx",
          code: `import { editable, getContent, getPosts, image, text } from "sitecms-next";

export default async function Home() {
  const content = await getContent();
  const hero = image(content, "home", "hero.image");
  const posts = (await getPosts()).slice(0, 3);
  return (
    <main>
      <h1 {...editable("home", "hero.title")}>{text(content, "home", "hero.title", "Welcome")}</h1>
      {hero ? <img src={hero.src} alt={hero.alt} /> : null}
      <ul>{posts.map((p) => <li key={p.slug}>{p.title}</li>)}</ul>
    </main>
  );
}`,
        },
        {
          type: "p",
          text: "The init command checks the key first, saves `CMS_API_KEY` in `.env.local` (and makes sure `.gitignore` covers it), installs the package, creates the revalidate, preview and events routes as files under `app/api/sitecms/` (or `src/app`), creates `sitecms.config.ts` and adds `\"prebuild\": \"sitecms-next sync\"`. Existing routes and config are never overwritten, and `app/layout.tsx` and `next.config` are never touched. The full walkthrough is in the [documentation](/en/docs#install).",
        },
      ],
    },
    {
      id: "what-you-get",
      heading: "What does sitecms-next give you?",
      blocks: [
        {
          type: "table",
          head: ["What", "In sitecms-next", "Good to know"],
          rows: [
            ["Page content", "`getContent()` with the helpers `text`, `image`, `block` and `seo`", "Server components only, so the key stays on the server."],
            ["Posts", "`getPosts()` and `getPost(slug)`", "Published posts only. `getPost` returns `null` for a missing post."],
            ["Custom content types", "`getCollections()`, `getEntries(key)` and `getEntry(key, slugOrId)`", "Published entries only. Added in 0.7."],
            ["Languages", "`getContent({ locale: \"en\" })` or `createSitecms({ locale })`", "Sent only when set. A missing translation falls back to the default language."],
            ["Revalidate webhook", "`app/api/sitecms/revalidate/route.ts`, created by init", "Every request is tagged `sitecms`, and a verified webhook clears the tag."],
            ["Live preview", "`app/api/sitecms/preview/route.ts`, `<SitecmsPreview />` and `editable()`", "Static pages stay static; only the person previewing gets dynamic rendering. Pages only, not posts or entries."],
            ["Visitor statistics", "`app/api/sitecms/events/route.ts` and `<SitecmsAnalytics />`", "No cookies, no local storage, no third-party script."],
            ["Quote requests", "`submitQuoteRequest()` and `uploadQuoteAttachment()`", "In a server action, never from the browser."],
            ["CLI", "`sitecms-next init`, `sync`, `check`, `doctor`, `pull`", "`check` verifies the key and shows the webhook status."],
          ],
        },
        {
          type: "p",
          text: "A fully static export (`output: \"export\"`) cannot revalidate on the server. Paste a deploy hook from your host as the revalidate URL in the panel instead, and the site is rebuilt when the client saves or publishes.",
        },
      ],
    },
    limitsSection(`\`${NEXT.pkg}\` is version ${NEXT.version}; the Astro, Nuxt and SvelteKit packages are at ${ASTRO.version}. Without the App Router, init creates no routes.`),
    pricingSection(),
  ],
  faq: [
    {
      q: "Does it work with the Pages Router?",
      a: `The package requires ${EN_FRAMEWORK_REQUIRES.nextjs}. In a project without the App Router, init creates no routes. You can still receive the webhook yourself with \`verifyWebhook\`, or use the core package sitecms-js.`,
    },
    {
      q: "Does a change need a new deploy?",
      a: "Not on a site that renders on the server. Saving in the panel, or publishing on a site with draft mode, sends a signed webhook that clears the cache tag `sitecms`, and the next visitor gets the new content. A static export needs a deploy hook that rebuilds it.",
    },
    {
      q: "Which Next.js versions are supported?",
      a: `Next.js ${NEXT_MIN_VERSION} or later with the App Router (the peer dependency is \`next >= ${NEXT_MIN_VERSION}\`), on Node ${NEXT.node} or later. Live preview needs sitecms-next 0.4 or later and visitor statistics 0.6 or later; the current version is ${NEXT.version}.`,
    },
    swedishFaq,
    {
      q: "Can the client preview a post before publishing it?",
      a: "Not on your site. Live preview works for pages. Drafts of posts and entries in custom content types are visible in the panel only.",
    },
    costFaq,
  ],
  sources: sources(NEXT.pkg),
  related: related(),
  cta,
};

/** I menyordning: samma ordning som FRAMEWORKS. */
export const EN_FRAMEWORK_PAGES: ContentPage[] = [EN_NEXTJS_CMS, EN_ASTRO_CMS, EN_NUXT_CMS, EN_SVELTEKIT_CMS];

/** Sökväg per ramverksnyckel, för länkar från /en och /en/frameworks. */
export const EN_FRAMEWORK_PAGE_PATH: Record<Key, string> = {
  nextjs: `/${EN_NEXTJS_CMS.slug}`,
  astro: `/${EN_ASTRO_CMS.slug}`,
  nuxt: `/${EN_NUXT_CMS.slug}`,
  sveltekit: `/${EN_SVELTEKIT_CMS.slug}`,
};
