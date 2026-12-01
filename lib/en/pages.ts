import { PLANS, TRIAL_DAYS, TRIAL_MAX_SITES } from "../billing/plans";
import {
  analyticsLayoutSnippet,
  analyticsRouteSnippet,
  ANALYTICS_FILES,
  DEFAULT_CMS_URL,
  DEPLOY_HOOK_HOSTS,
  INIT_COMMAND,
  npmConfigSnippet,
  npmPackageJsonSnippet,
  npmPostsSnippet,
  npmQuoteSnippet,
  npmRevalidateSnippet,
  npmSeoSnippet,
  npmUsageSnippet,
  PREVIEW_FILES,
  previewEditableSnippet,
  previewLayoutSnippet,
  previewNextConfigSnippet,
  previewRouteSnippet,
  REVALIDATE_ROUTE_PATH,
  SITE_API_PATH,
  SNIPPET_FILES,
} from "../integration-snippets";
import { AUTHOR, FRAMEWORKS, LIMITS, NEXT_MIN_VERSION } from "../site-facts";
import type { ContentPage } from "../pages/types";
import { EN_AFTER_TRIAL, EN_ENTITY_DESCRIPTION, EN_INCLUDED, EN_LANGUAGE_NOTE, EN_PRICE_NOTE, enKeyFacts, enPlanSummary, sek } from "./facts";
import { US_LIMITS_EN } from "../compare/en";

const cta = {
  title: "Try it on a real site",
  text: `${TRIAL_DAYS} days, every feature and no card. Connect a site with one command and invite the customer. The panel is in Swedish.`,
  primary: { href: "/signup", label: `Try free for ${TRIAL_DAYS} days` },
  secondary: { href: "/en/pricing", label: "See pricing" },
};

const planRows = () => PLANS.map((p) => [p.name, String(p.maxSites), sek(p.monthly), sek(p.yearly)]);
const [solo, , byra] = PLANS;

export const EN_HOME: ContentPage = {
  slug: "en",
  lang: "en",
  pair: { sv: "/", en: "/en" },
  title: "sitecms: a Swedish headless CMS for Next.js sites",
  h1: "A Swedish headless CMS where customers edit their own Next.js site",
  description:
    "sitecms lets small businesses edit text, images, news and prices on a Next.js site. One command connects it. Panel in Swedish, prices in SEK, 30 days free.",
  eyebrow: "sitecms in English",
  schema: "WebPage",
  answer: `sitecms is a Swedish headless CMS for small business websites built in Next.js. The developer connects the site with one command, and the customer edits text, images, news, services and prices in a panel. It costs from ${sek(solo.monthly)} per month, with ${TRIAL_DAYS} days free and no card. The panel and support are in Swedish.`,
  published: "2026-11-30",
  modified: "2026-11-30",
  sections: [
    {
      id: "what-it-is",
      heading: "What is sitecms?",
      blocks: [
        { type: "p", text: EN_ENTITY_DESCRIPTION },
        {
          type: "p",
          text: "The developer declares which texts and images the customer may change, in a `sitecms.config.ts` file. The customer edits those fields in a simple panel and cannot break the layout. When they save, the site shows the change within seconds, without a new deploy.",
        },
        {
          type: "tip",
          title: "Read this first",
          text: EN_LANGUAGE_NOTE,
        },
      ],
    },
    {
      id: "who-is-it-for",
      heading: "Who is sitecms for?",
      blocks: [
        {
          type: "ul",
          items: [
            "**Developers and agencies** in Sweden who build small business sites in Next.js and are tired of change requests for opening hours, prices and photos.",
            "**Small businesses** with a Next.js site that someone else built, who want to edit it without calling the developer.",
            "**Not for** sites on WordPress, Wix or Squarespace, sites that need several languages, or projects that need custom content types or a visual page builder.",
          ],
        },
        {
          type: "p",
          text: "If you are building for a non-Swedish audience, check that a Swedish-only panel works for your customers. If it does not, [Sanity](/en/compare/sanity) or [Payload](/en/compare/payload) are better fits.",
        },
      ],
    },
    {
      id: "how-it-works",
      heading: "How does the integration work?",
      blocks: [
        {
          type: "ol",
          items: [
            "Create an account and a site in the panel. You get an API key, shown once.",
            `Run \`${INIT_COMMAND}\` in the root of the Next.js project. It saves \`CMS_API_KEY\` in \`.env.local\`, installs the package, creates the revalidate, preview and events routes and a \`${SNIPPET_FILES.config}\`, and adds a \`prebuild\` step that syncs the fields.`,
            "Add `CMS_API_KEY` as an environment variable where the site is hosted, and deploy.",
            "Read the content in server components with `getContent()` and the helpers `text()`, `image()` and `block()`.",
            "Invite the customer by email as an editor.",
          ],
        },
        { type: "code", lang: "tsx", filename: "app/page.tsx", code: npmUsageSnippet() },
        {
          type: "p",
          text: "The full walkthrough, with revalidation, live preview, analytics and quote requests, is in the [documentation](/en/docs). The snippets there are the same ones used in the Swedish documentation, so labels and comments inside them are in Swedish.",
        },
      ],
    },
    {
      id: "pricing",
      heading: "What does sitecms cost?",
      blocks: [
        {
          type: "table",
          caption: EN_PRICE_NOTE,
          head: ["Plan", "Sites", "Per month", "Per year"],
          rows: planRows(),
        },
        {
          type: "p",
          text: `Every feature is in every plan. The plans differ only in how many sites the account may own. The first ${TRIAL_DAYS} days are free with up to ${TRIAL_MAX_SITES} sites and no card. ${EN_AFTER_TRIAL} More detail is on the [pricing page](/en/pricing).`,
        },
      ],
    },
    {
      id: "limits",
      heading: "What does sitecms not do?",
      blocks: [{ type: "ul", items: [...US_LIMITS_EN] }],
    },
  ],
  faq: [
    { q: "What is sitecms?", a: EN_ENTITY_DESCRIPTION },
    {
      q: "Is there an English interface?",
      a: "No. The editing panel, the emails and support are in Swedish. The documentation and the comparisons on this site are available in English, and the npm package and the API are language-neutral.",
    },
    {
      q: "What does sitecms cost?",
      a: `${enPlanSummary()}. ${EN_PRICE_NOTE} The first ${TRIAL_DAYS} days are free and need no card.`,
    },
    {
      q: "Which frameworks does it support?",
      a: `Next.js ${NEXT_MIN_VERSION} or later with the App Router, through the npm package sitecms-next. Other frameworks can read the content over the REST API and rebuild through a deploy hook.`,
    },
    {
      q: "Can I run sitecms on my own server?",
      a: "No. sitecms is a hosted service. The sitecms-next package is MIT-licensed, but the panel and the API are run by the company behind sitecms.",
    },
    {
      q: "Does it support multiple languages?",
      a: "No. One piece of content has one language. If your site needs several languages, choose a CMS with built-in localisation.",
    },
    {
      q: "Who builds sitecms?",
      a: `${AUTHOR.name}, a developer in ${AUTHOR.place}, Sweden. It is a young product with one developer behind it. Contact: ${AUTHOR.email}.`,
    },
  ],
  related: [
    { href: "/en/what-is-sitecms", label: "What is sitecms? Key facts", note: "The facts in one table." },
    { href: "/en/docs", label: "Documentation", note: "Install, configure, preview, analytics." },
    { href: "/en/compare", label: "Compare with other CMSs", note: "Sanity, Payload, Strapi and Contentful." },
    { href: "/en/pricing", label: "Pricing" },
  ],
  cta,
};

export const EN_WHAT_IS: ContentPage = {
  slug: "en/what-is-sitecms",
  lang: "en",
  pair: { sv: "/fakta", en: "/en/what-is-sitecms" },
  title: "What is sitecms? Key facts, pricing and limits",
  h1: "What is sitecms? Key facts in one table",
  description:
    "Key facts about sitecms: what it is, who it is for, pricing per plan in SEK, technology, what it does not do and the fact that the panel is in Swedish.",
  eyebrow: "Key facts",
  schema: "WebPage",
  answer: `sitecms is a Swedish headless CMS for small business websites built in Next.js. It costs ${PLANS.map((p) => `${sek(p.monthly)} per month for ${p.maxSites} ${p.maxSites === 1 ? "site" : "sites"}`).join(", ")}, with no VAT added. The first ${TRIAL_DAYS} days are free without a card. The panel and support are in Swedish.`,
  published: "2026-11-30",
  modified: "2026-11-30",
  sections: [
    {
      id: "key-facts",
      heading: "What are the key facts about sitecms?",
      blocks: [
        {
          type: "table",
          caption: "The facts are taken from the product's code and price list and updated when they change.",
          head: ["Property", "Fact"],
          rows: enKeyFacts().map(([a, b]) => [a, b]),
        },
      ],
    },
    {
      id: "pricing",
      heading: "What does each plan cost?",
      blocks: [
        { type: "table", caption: EN_PRICE_NOTE, head: ["Plan", "Sites", "Per month", "Per year"], rows: planRows() },
        {
          type: "p",
          text: `Every feature is in every plan: ${EN_INCLUDED.join("; ").toLowerCase()}. Need more than ${byra.maxSites} sites? Email us. More on the [pricing page](/en/pricing).`,
        },
      ],
    },
    {
      id: "language",
      heading: "Is sitecms available in English?",
      blocks: [
        { type: "p", text: EN_LANGUAGE_NOTE },
        {
          type: "p",
          text: "This English section covers the product, pricing, documentation and comparisons. The sign-up and the panel are in Swedish. The npm package, the REST API and the documentation are in a form that works the same regardless of language.",
        },
      ],
    },
  ],
  faq: [
    { q: "What is sitecms?", a: EN_ENTITY_DESCRIPTION },
    {
      q: "What does sitecms cost?",
      a: `${enPlanSummary()}. ${EN_PRICE_NOTE}`,
    },
    { q: "Is there a free trial?", a: `Yes, ${TRIAL_DAYS} days without entering a card.` },
    { q: "Is the panel in English?", a: "No, it is in Swedish only today." },
  ],
  related: [
    { href: "/en", label: "sitecms in English" },
    { href: "/en/pricing", label: "Pricing" },
    { href: "/en/docs", label: "Documentation" },
    { href: "/en/compare", label: "Compare with other CMSs" },
  ],
  cta,
};

export const EN_DOCS: ContentPage = {
  slug: "en/docs",
  lang: "en",
  pair: { sv: "/docs", en: "/en/docs" },
  title: "sitecms-next docs: connect a Next.js site to a CMS",
  h1: "Connect a Next.js site to sitecms: the integration guide",
  description:
    "Install sitecms-next, run npx sitecms-next init, declare fields, read content, add posts and SEO, revalidate, set up live preview, analytics and quote requests.",
  eyebrow: "Documentation",
  schema: "Article",
  answer: `Run \`${INIT_COMMAND}\` in your Next.js project (${NEXT_MIN_VERSION} or later, App Router), paste in the API key from the panel, declare editable fields in \`sitecms.config.ts\` and read them in server components with \`getContent()\`. The only environment variable is \`CMS_API_KEY\`. Saving in the panel refreshes the site within seconds.`,
  published: "2026-11-30",
  modified: "2026-11-30",
  sections: [
    {
      id: "install",
      heading: "How do I install sitecms-next?",
      blocks: [
        {
          type: "p",
          text: "Create an account and a site in the panel (the panel is in Swedish), copy the API key, and run this in the project root, where `package.json` is:",
        },
        { type: "code", lang: "bash", code: INIT_COMMAND },
        {
          type: "p",
          text: "The command checks the key against sitecms before it writes anything, saves `CMS_API_KEY` in `.env.local` (and makes sure `.gitignore` covers it), installs `sitecms-next` if it is missing, creates the routes and the config file, and adds `\"prebuild\": \"sitecms-next sync\"` to `package.json`. It can be run again: existing routes and config are never overwritten. `app/layout.tsx` and `next.config` are never touched.",
        },
        {
          type: "tip",
          title: "About the snippets",
          text: "The code on this page is the same code as in the Swedish documentation. Field labels, help texts and comments inside the snippets are in Swedish because that is what the customer sees in the panel. Replace them with your own.",
        },
      ],
    },
    {
      id: "env",
      heading: "Which environment variables do I need?",
      blocks: [
        {
          type: "p",
          text: `Only \`CMS_API_KEY\`. It decides which site the content is read from and verifies the webhook. Put it in \`.env.local\` and in the environment of your host (Vercel, Netlify, Cloudflare, Render or your own server). \`CMS_API_URL\` is optional and defaults to \`${DEFAULT_CMS_URL}\`.`,
        },
      ],
    },
    {
      id: "config",
      heading: "How do I declare the editable fields?",
      blocks: [
        {
          type: "p",
          text: "List the pages and fields the customer may edit in `sitecms.config.ts`. Field types are `text`, `richtext` (Markdown, also delivered as HTML) and `image` (URL plus alt text). Give each field a label, a help text and a default with today's content.",
        },
        { type: "code", lang: "ts", filename: SNIPPET_FILES.config, code: npmConfigSnippet({ domain: null }) },
        { type: "code", lang: "json", filename: "package.json", code: npmPackageJsonSnippet() },
        {
          type: "p",
          text: "The sync runs before each build. It creates missing pages and fields in sitecms and never overwrites what the customer has written. Fields removed from the config stay until you run `sitecms-next sync --prune`. An invalid config stops the build.",
        },
      ],
    },
    {
      id: "read-content",
      heading: "How do I read content in a page?",
      blocks: [
        { type: "code", lang: "tsx", filename: "app/page.tsx", code: npmUsageSnippet() },
        {
          type: "ul",
          items: [
            "`getContent()` returns the whole site: `{ site, pages, services, seo }`.",
            "`text(content, page, key, fallback?)` returns a string.",
            "`image(content, page, key)` returns `{ src, alt }` or `null`.",
            "`block(content, page, key)` returns `{ value, html, alt }`, always strings. `html` is ready-made HTML for rich text and escaped text otherwise.",
            "`seo(content, page)` returns `{ title, description, ogImage }` or `null`.",
          ],
        },
        {
          type: "warning",
          title: "Server components only",
          text: "Read content on the server. In a client component or in the browser the API key would be exposed.",
        },
      ],
    },
    {
      id: "seo-posts",
      heading: "How do I use SEO fields and posts?",
      blocks: [
        { type: "p", text: "The customer edits SEO title and description per page in the panel. Read them in `generateMetadata`:" },
        { type: "code", lang: "tsx", code: npmSeoSnippet() },
        {
          type: "p",
          text: "Posts (news) use `getPosts()` for the published list, newest first and without body text, and `getPost(slug)` for one post with `body` (Markdown) and `bodyHtml`. It returns `null` when the post is missing or not published.",
        },
        { type: "code", lang: "tsx", code: npmPostsSnippet() },
      ],
    },
    {
      id: "revalidation",
      heading: "How does revalidation work without a new deploy?",
      blocks: [
        {
          type: "p",
          text: `Every request made by sitecms-next is tagged with the cache tag \`sitecms\`. When the customer saves, sitecms sends a signed POST to your revalidate route (\`${REVALIDATE_ROUTE_PATH}\`), which clears the tag. The next visitor gets the new content. \`init\` creates the route for you:`,
        },
        { type: "code", lang: "ts", filename: SNIPPET_FILES.revalidate, code: npmRevalidateSnippet() },
        {
          type: "ul",
          items: [
            "The webhook is signed with HMAC-SHA256 and a timestamp. The package verifies it and rejects anything older than 300 seconds.",
            "On the first production build, `sitecms-next sync` sends the site's address so sitecms can fill in the revalidate URL, but only if it is empty. Preview deployments never set it.",
            "Check the connection at any time with `npx sitecms-next check`, or with the test button under Integration in the panel.",
            "A site that is fully static (`output: \"export\"`) cannot revalidate on the server. Use a deploy hook as the revalidate URL instead.",
          ],
        },
      ],
    },
    {
      id: "live-preview",
      heading: "How do I set up live preview?",
      blocks: [
        {
          type: "p",
          text: "When the customer edits a page in the panel, the real site is shown in an iframe beside the fields and updates as they type, before anything is saved. Clicking a marked element jumps to its field. It needs sitecms-next 0.4 or later. Unsaved changes live in a short-lived session and are visible only in the preview. There are no drafts: Save goes live immediately.",
        },
        { type: "p", text: `First the route \`${PREVIEW_FILES.route}\`, which \`init\` creates for you:` },
        { type: "code", lang: "ts", filename: PREVIEW_FILES.route, code: previewRouteSnippet() },
        { type: "p", text: "Add the component last in `<body>`:" },
        { type: "code", lang: "tsx", filename: PREVIEW_FILES.layout, code: previewLayoutSnippet() },
        { type: "p", text: "Mark editable elements with `editable(page, key)`, using the same page and key as in the config:" },
        { type: "code", lang: "tsx", filename: "app/page.tsx", code: previewEditableSnippet() },
        { type: "p", text: "Allow the panel to embed the site, and remove `X-Frame-Options` if the site sets it:" },
        { type: "code", lang: "ts", filename: PREVIEW_FILES.nextConfig, code: previewNextConfigSnippet() },
      ],
    },
    {
      id: "analytics",
      heading: "How do I add cookie-free analytics?",
      blocks: [
        {
          type: "p",
          text: "sitecms-next 0.6 and later has built-in visitor statistics, shown in the panel under `SEO & Trafik` (SEO & Traffic): visitors, page views, pages, sources, countries and devices. It uses no cookies and no local storage and loads no third-party script. sitecms stores daily totals only, never the IP address, user agent or raw events, and unique visitors are counted with a daily hash so nobody can be followed between days.",
        },
        { type: "code", lang: "ts", filename: ANALYTICS_FILES.route, code: analyticsRouteSnippet() },
        { type: "code", lang: "tsx", filename: ANALYTICS_FILES.layout, code: analyticsLayoutSnippet() },
        {
          type: "p",
          text: "To debug, the network tab should show a `POST /api/sitecms/events` returning 204 on each navigation. A 404 means the route is missing. A 204 with nothing in the panel usually means `CMS_API_KEY` is missing at the host or belongs to another site.",
        },
      ],
    },
    {
      id: "quote-requests",
      heading: "How do I send quote requests to the panel?",
      blocks: [
        {
          type: "p",
          text: "A contact or quote form on the site can send its submissions to the panel with `submitQuoteRequest()`, and attachments (jpg, png, webp, heic or pdf, up to 10 MB each, at most 10) with `uploadQuoteAttachment()`. Do it in a server action, never from the browser. Phone number and consent are required, and the API rate-limits per IP hash. Requests are deleted after 12 months, and the panel can email the site's contact address.",
        },
        { type: "code", lang: "ts", filename: "app/offert/actions.ts", code: npmQuoteSnippet() },
      ],
    },
    {
      id: "other-frameworks",
      heading: "What if the site is not built in Next.js?",
      blocks: [
        {
          type: "p",
          text: `The REST API is at \`${DEFAULT_CMS_URL}${SITE_API_PATH}\` and is authenticated with an \`x-api-key\` header. Use it on the server only. To rebuild the site when the customer saves, paste a deploy hook URL from your host (${DEPLOY_HOOK_HOSTS.map((h) => h.name).join(", ")}) as the revalidate URL under Integration. Frameworks such as Astro, SvelteKit or Nuxt can read the content at build time that way. Next.js with the App Router is the supported main path, and the other routes are yours to build.`,
        },
        { type: "code", lang: "bash", code: `curl -s -H "x-api-key: $CMS_API_KEY" ${DEFAULT_CMS_URL}${SITE_API_PATH}/content` },
        { type: "p", text: "The full API reference is in the [Swedish documentation](/docs#api); the endpoints and JSON shapes are the same." },
      ],
    },
  ],
  faq: [
    {
      q: "How do I connect a Next.js site to sitecms?",
      a: `Run \`${INIT_COMMAND}\` in the project root, paste in the API key from the panel, add \`CMS_API_KEY\` where the site is hosted and deploy. Then read content with \`getContent()\` in server components.`,
    },
    {
      q: "Which Next.js versions work?",
      a: `Next.js ${NEXT_MIN_VERSION} or later with the App Router. The package has no dependencies of its own.`,
    },
    {
      q: "Do changes need a new deploy?",
      a: "No. Saving in the panel triggers a signed webhook that clears the cache tag `sitecms`, so the site shows the change within seconds.",
    },
    {
      q: "Does the analytics need a cookie banner?",
      a: "The built-in analytics sets no cookies and uses no local storage, so it does not need a cookie banner for itself. Your own legal assessment still applies to the rest of your site.",
    },
    {
      q: "Is the documentation available in English only here?",
      a: "This page is a condensed English version. The complete reference, including every API endpoint and the webhook signature format, is in the Swedish documentation.",
    },
  ],
  sources: [{ title: "sitecms-next on npm", url: "https://www.npmjs.com/package/sitecms-next" }],
  related: [
    { href: "/en", label: "sitecms in English" },
    { href: "/en/pricing", label: "Pricing" },
    { href: "/en/compare", label: "Compare with other CMSs" },
    { href: "/docs", label: "Full documentation (Swedish)" },
  ],
  cta,
};

// STUB (fas 6, förarbete): EN_FEATURES och EN_FRAMEWORKS har giltiga fält och kort sann
// platshållartext. Agent E fyller i dem. Behåll slug och pair (registrerade i sitemap,
// /en/llms.txt och GuideShell).

export const EN_FEATURES: ContentPage = {
  slug: "en/features",
  lang: "en",
  pair: { sv: "/funktioner", en: "/en/features" },
  title: "sitecms features: drafts, languages, roles",
  h1: "What can sitecms do? Every feature",
  description:
    "The sitecms features: drafts and publishing, scheduling, version history, multiple languages, custom content types, custom roles and five frameworks.",
  eyebrow: "Features",
  schema: "WebPage",
  answer: `sitecms lets the business owner edit texts, images, posts, services and SEO on their own website. Release 1.0 adds drafts and publishing, scheduled publishing, version history, up to ${LIMITS.locales} languages per site, custom content types, custom roles and packages for five frameworks. Every feature is in every plan. The panel is in Swedish.`,
  published: "2026-12-01",
  modified: "2026-12-01",
  sections: [
    {
      id: "release-1-0",
      heading: "What is new in release 1.0?",
      blocks: [
        {
          type: "ul",
          items: [
            "Drafts and publishing: with draft mode, changes are saved as drafts and go live when someone publishes. Draft mode is chosen per site; new sites have it on, existing sites off.",
            "Scheduled publishing: a draft is published at the chosen time, with a few minutes' delay.",
            `Version history: the ${LIMITS.revisionCount} latest versions and every version from the last ${LIMITS.revisionDays} days are kept and can be compared and restored.`,
            `Multiple languages: up to ${LIMITS.locales} languages per site, fetched with \`?locale=\`.`,
            `Custom content types: up to ${LIMITS.collections} collections per site, ${LIMITS.fields} fields per collection and ${LIMITS.entries} entries per collection.`,
            `Custom roles: up to ${LIMITS.roles} roles per site, built from ${LIMITS.permissions} permissions.`,
            "Frameworks: packages for Next.js, Astro, Nuxt and SvelteKit, and the core package sitecms-js for plain JavaScript.",
          ],
        },
      ],
    },
  ],
  faq: [{ q: "Do the new features cost extra?", a: "No. Every feature is in every plan. The plans differ only in the number of sites." }],
  related: [
    { href: "/en/frameworks", label: "Frameworks" },
    { href: "/en/pricing", label: "Pricing" },
    { href: "/en/docs", label: "Documentation" },
  ],
  cta,
};

export const EN_FRAMEWORKS: ContentPage = {
  slug: "en/frameworks",
  lang: "en",
  pair: { sv: "/funktioner/ramverk", en: "/en/frameworks" },
  title: "Frameworks that work with sitecms",
  h1: "Which frameworks work with sitecms?",
  description:
    "sitecms has npm packages for Next.js, Astro, Nuxt and SvelteKit, and the core package sitecms-js for plain JavaScript. Each one is set up with one command.",
  eyebrow: "Frameworks",
  schema: "Article",
  answer: `sitecms has one npm package per framework: ${FRAMEWORKS.map((f) => `${f.pkg} for ${f.key === "js" ? "plain JavaScript" : f.name}`).join(", ")}. Each package is a typed client that is set up with one command, for example \`npx sitecms-astro init\`, and the environment variable CMS_API_KEY.`,
  published: "2026-12-01",
  modified: "2026-12-01",
  sections: [
    {
      id: "packages",
      heading: "Which package should I use?",
      blocks: [
        {
          type: "table",
          head: ["Framework", "Package", "Version", "Set up with"],
          rows: FRAMEWORKS.map((f) => [f.key === "js" ? "Plain JavaScript" : f.name, `\`${f.pkg}\``, f.version, `\`${f.init}\``]),
        },
      ],
    },
  ],
  faq: [
    {
      q: "Does sitecms work without a framework?",
      a: "Yes. The core package sitecms-js is a client without dependencies that the other packages are built on, and the REST API can be called directly from the server.",
    },
  ],
  related: [
    { href: "/en/features", label: "Every feature" },
    { href: "/en/docs", label: "Documentation" },
    { href: "/en/pricing", label: "Pricing" },
  ],
  cta,
};

export const EN_PAGES: ContentPage[] = [EN_HOME, EN_WHAT_IS, EN_DOCS, EN_FEATURES, EN_FRAMEWORKS];
