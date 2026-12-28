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
import { AUTHOR, COLLECTION_FIELD_TYPE_KEYS, FRAMEWORKS, LIMITS, NEXT_MIN_VERSION, RELEASE_DATE } from "../site-facts";
import type { ContentPage } from "../pages/types";
import { EN_COMPARISONS } from "../compare/en";
import { EN_FRAMEWORK_PAGE_PATH, EN_FRAMEWORK_PAGES } from "./framework-pages";
import {
  EN_AFTER_TRIAL,
  EN_ENTITY_DESCRIPTION,
  EN_FRAMEWORK_NAMES,
  EN_FRAMEWORK_REQUIRES,
  EN_INCLUDED,
  EN_LANGUAGE_NOTE,
  EN_LIMITS,
  EN_PRICE_NOTE,
  enFrameworkList,
  enKeyFacts,
  enPlanSummary,
  sek,
} from "./facts";

const cta = {
  title: "Try it on a real site",
  text: `${TRIAL_DAYS} days, every feature and no card. Connect a site with one command and invite the customer. The panel is in Swedish or English.`,
  primary: { href: "/signup?lang=en", label: `Try free for ${TRIAL_DAYS} days` },
  secondary: { href: "/en/pricing", label: "See pricing" },
};

const planRows = () => PLANS.map((p) => [p.name, String(p.maxSites), sek(p.monthly), sek(p.yearly)]);
const [solo, , byra] = PLANS;
const entries = LIMITS.entries.toLocaleString("en-US");

const NUMBER_WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
/** "ten comparisons (Sanity, Payload, …)" ur EN_COMPARISONS, så att texten aldrig blir inaktuell. */
const comparisonsPhrase = () =>
  `${NUMBER_WORDS[EN_COMPARISONS.length] ?? EN_COMPARISONS.length} comparisons (${EN_COMPARISONS.map((c) => c.name).join(", ").replace(/, ([^,]+)$/, " and $1")})`;
/** "[Next.js](/en/nextjs-cms), [Astro](/en/astro-cms), [Nuxt](/en/nuxt-cms) and [SvelteKit](/en/sveltekit-cms)" */
const frameworkPageLinks = () =>
  FRAMEWORKS.filter((f) => f.key !== "js")
    .map((f) => `[${EN_FRAMEWORK_NAMES[f.key]}](${EN_FRAMEWORK_PAGE_PATH[f.key as keyof typeof EN_FRAMEWORK_PAGE_PATH]})`)
    .join(", ")
    .replace(/, ([^,]+)$/, " and $1");

export const EN_HOME: ContentPage = {
  slug: "en",
  lang: "en",
  pair: { sv: "/", en: "/en" },
  title: "sitecms: a Swedish headless CMS for small sites",
  h1: "A Swedish headless CMS where customers edit their own website",
  description:
    "sitecms lets small businesses edit text, images and prices on their own site. One command connects Next.js, Astro, Nuxt, SvelteKit or JavaScript. 30 days free.",
  eyebrow: "sitecms in English",
  schema: "WebPage",
  answer: `sitecms is a Swedish headless CMS for small business websites. The developer connects the site with one command and an npm package for ${enFrameworkList()}, and the customer edits text, images, news, services and prices in a panel. It costs from ${sek(solo.monthly)} per month, with ${TRIAL_DAYS} days free and no card. The panel is in Swedish or English, support in Swedish.`,
  published: "2026-11-30",
  modified: "2026-12-22",
  sections: [
    {
      id: "what-it-is",
      heading: "What is sitecms?",
      blocks: [
        { type: "p", text: EN_ENTITY_DESCRIPTION },
        {
          type: "p",
          text: "The developer declares which texts and images the customer may change, in a `sitecms.config.ts` file, and can declare custom content types such as team members or case studies. The customer edits those fields in a simple panel and cannot break the layout. When they save, the site shows the change within seconds, without a new deploy. If the site uses draft mode, the change shows when someone publishes it instead.",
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
            "**Developers and agencies** in Sweden who build small business sites and are tired of change requests for opening hours, prices and photos.",
            `**Small businesses** with a site in ${enFrameworkList()} that someone else built, who want to edit it without calling the developer.`,
            "**Not for** sites on WordPress, Wix or Squarespace, or for projects that need a visual page builder, relations between content types or a GraphQL API.",
          ],
        },
        {
          type: "p",
          text: "Support is in Swedish only. If you or your customers need support in English, sitecms is not the right choice.",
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
            "Run the init command for your framework in the root of the project, for example `npx sitecms-next init`. It saves `CMS_API_KEY`, installs the package, sets up the routes that the framework needs and creates a `sitecms.config.ts`, and adds a `prebuild` step that syncs the fields.",
            "Add `CMS_API_KEY` as an environment variable where the site is hosted, and deploy.",
            "Read the content on the server with the package's `getContent()` and the helpers `text()`, `image()` and `block()`.",
            "Invite the customer by email as an editor.",
          ],
        },
        { type: "code", lang: "tsx", filename: "app/page.tsx", code: npmUsageSnippet() },
        {
          type: "p",
          text: `The example is Next.js. The other packages work the same way, with their own init command and a few framework-specific files, and are listed on the [frameworks page](/en/frameworks). Each framework also has its own page with a quick start, what the package covers and its limits: ${frameworkPageLinks()}. The full walkthrough, with revalidation, live preview, analytics and quote requests, is in the [documentation](/en/docs). The snippets there are the same ones used in the Swedish documentation, so labels and comments inside them are in Swedish.`,
        },
      ],
    },
    {
      id: "features",
      heading: "What can the customer and the developer do?",
      blocks: [
        {
          type: "ul",
          items: [
            "**Drafts and publishing:** with draft mode, changes are saved as drafts and go live when someone publishes. Draft mode is chosen per site.",
            "**Scheduled publishing:** publish a draft at a chosen time.",
            `**Version history:** the ${LIMITS.revisionCount} latest versions of every item, and everything from the last ${LIMITS.revisionDays} days, can be compared and restored.`,
            `**Multiple languages:** up to ${LIMITS.locales} languages per site, translated field by field and fetched with \`?locale=\`.`,
            `**Custom content types:** up to ${LIMITS.collections} collections per site, ${LIMITS.fields} fields each and ${entries} entries per collection.`,
            `**Roles and permissions:** up to ${LIMITS.roles} custom roles per site, built from ${LIMITS.permissions} permissions.`,
          ],
        },
        {
          type: "p",
          text: "Every feature is in every plan. Details and honest limits are on the [features page](/en/features).",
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
      blocks: [{ type: "ul", items: [...EN_LIMITS] }],
    },
  ],
  faq: [
    { q: "What is sitecms?", a: EN_ENTITY_DESCRIPTION },
    {
      q: "Is there an English interface?",
      a: `Yes. The panel, sign-up, login and account emails are in Swedish and English. Support is in Swedish. This site has an English integration guide, feature pages, a page per framework and ${comparisonsPhrase()}; the full documentation and the guides are in Swedish. The npm packages and the API are language-neutral.`,
    },
    {
      q: "What does sitecms cost?",
      a: `${enPlanSummary()}. ${EN_PRICE_NOTE} The first ${TRIAL_DAYS} days are free and need no card.`,
    },
    {
      q: "Which frameworks does it support?",
      a: `${FRAMEWORKS.filter((f) => f.key !== "js")
        .map((f) => `${EN_FRAMEWORK_NAMES[f.key]} (${f.pkg}, ${f.key === "js" ? "no framework needed" : EN_FRAMEWORK_REQUIRES[f.key]})`)
        .join(", ")} and plain JavaScript (sitecms-js). Each has its own npm package, set up with one command. Any other environment can read the content over the REST API.`,
    },
    {
      q: "Does it support multiple languages?",
      a: `Yes, as content. A site can have up to ${LIMITS.locales} languages, and the customer translates text field by field in the panel. The API returns one language at a time with \`?locale=\` and falls back to the default language where a translation is missing. The panel itself is available in Swedish and English only, and routing and hreflang tags on the customer's site are the developer's job.`,
    },
    {
      q: "Are there drafts?",
      a: "Yes, if the site has draft mode on. Then Save stores a draft, and the change goes live when someone publishes it, immediately or at a scheduled time. New sites have draft mode on, existing sites have it off until the owner turns it on.",
    },
    {
      q: "Can I run sitecms on my own server?",
      a: "No. sitecms is a hosted service. The npm packages are MIT-licensed, but the panel and the API are run by the company behind sitecms.",
    },
    {
      q: "Who builds sitecms?",
      a: `${AUTHOR.name}, a developer in ${AUTHOR.place}, Sweden. It is a young product with one developer behind it. Contact: ${AUTHOR.email}.`,
    },
  ],
  related: [
    { href: "/en/features", label: "Every feature", note: "Drafts, scheduling, history, languages, content types and roles." },
    { href: "/en/frameworks", label: "Frameworks", note: "Five packages and a quick start for each." },
    ...EN_FRAMEWORK_PAGES.map((p) => ({ href: `/${p.slug}`, label: p.h1 })),
    { href: "/en/what-is-sitecms", label: "What is sitecms? Key facts", note: "The facts in one table." },
    { href: "/en/docs", label: "Documentation", note: "Install, configure, preview, analytics." },
    { href: "/en/compare", label: "Compare with other CMSs", note: "Honest comparisons, including when others fit better." },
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
    "Key facts about sitecms: what it is, who it is for, pricing in SEK, frameworks, features and limits, what it does not do, and which languages the panel has.",
  eyebrow: "Key facts",
  schema: "WebPage",
  answer: `sitecms is a Swedish headless CMS for small business websites, connected with an npm package for ${enFrameworkList()}. It costs ${PLANS.map((p) => `${sek(p.monthly)} per month for ${p.maxSites} ${p.maxSites === 1 ? "site" : "sites"}`).join(", ")}, with no VAT added. The first ${TRIAL_DAYS} days are free without a card. The panel is in Swedish or English, support in Swedish.`,
  published: "2026-11-30",
  modified: "2026-12-22",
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
      id: "limits",
      heading: "What are the limits?",
      blocks: [
        {
          type: "table",
          caption: "The limits are the same in every plan. They are read from the code.",
          head: ["What", "Limit"],
          rows: [
            ["Languages per site", String(LIMITS.locales)],
            ["Custom content types (collections) per site", String(LIMITS.collections)],
            ["Fields per collection", String(LIMITS.fields)],
            ["Entries per collection", entries],
            ["Custom roles per site", String(LIMITS.roles)],
            ["Permissions to build a role from", String(LIMITS.permissions)],
            ["Version history", `The ${LIMITS.revisionCount} latest versions of each item, and every version from the last ${LIMITS.revisionDays} days`],
            ["Editors", "Unlimited"],
          ],
        },
        { type: "p", text: "Details on each feature are on the [features page](/en/features)." },
      ],
    },
    {
      id: "pricing",
      heading: "What does each plan cost?",
      blocks: [
        { type: "table", caption: EN_PRICE_NOTE, head: ["Plan", "Sites", "Per month", "Per year"], rows: planRows() },
        {
          type: "p",
          text: `Every feature is in every plan, including:`,
        },
        { type: "ul", items: [...EN_INCLUDED] },
        {
          type: "p",
          text: `Need more than ${byra.maxSites} sites? Email us. More on the [pricing page](/en/pricing).`,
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
          text: `This English section covers the product, pricing, an integration guide, a page per framework and ${comparisonsPhrase()}. The full documentation at /docs, the guides and support are in Swedish. The sign-up and the panel are in Swedish or English. The npm packages, the REST API and the documentation work the same regardless of language. Do not confuse this with the multiple-language feature: a site can serve up to ${LIMITS.locales} languages to its visitors, while the panel the customer edits in has two: Swedish and English.`,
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
    { q: "Is the panel in English?", a: `Yes. Swedish is the default and each user can pick English. Websites built with sitecms can still have content in up to ${LIMITS.locales} languages.` },
  ],
  related: [
    { href: "/en", label: "sitecms in English" },
    { href: "/en/features", label: "Every feature" },
    { href: "/en/frameworks", label: "Frameworks" },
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
  title: "sitecms docs: connect your site with one command",
  h1: "Connect a website to sitecms: the integration guide",
  description:
    "Connect Next.js, Astro, Nuxt, SvelteKit or plain JavaScript to sitecms: init commands, content, ?locale=, collections, drafts, preview, revalidation, REST API.",
  eyebrow: "Documentation",
  schema: "Article",
  answer: `Run the init command for your framework in the project root (for example \`${INIT_COMMAND}\`), paste in the API key from the panel, declare editable fields in \`sitecms.config.ts\` and read them on the server with \`getContent()\`. There are packages for Next.js, Astro, Nuxt, SvelteKit and plain JavaScript. The only environment variable is \`CMS_API_KEY\`. Saving in the panel (or publishing, if the site has draft mode) refreshes the site within seconds.`,
  published: "2026-11-30",
  modified: "2026-12-28",
  sections: [
    {
      id: "packages",
      heading: "Which package do I install?",
      blocks: [
        {
          type: "p",
          text: "There is one npm package per framework, and all of them are built on the framework-neutral core `sitecms-js`. Each is set up with one command, run in the project root where `package.json` is. The sections below start with Next.js and then cover the other four.",
        },
        {
          type: "table",
          head: ["Package", "Version", "Requirements", "Set up with"],
          rows: FRAMEWORKS.map((f) => [`\`${f.pkg}\``, f.version, `${EN_FRAMEWORK_REQUIRES[f.key]}. Node ${f.node} or later`, `\`${f.init}\``]),
        },
        {
          type: "warning",
          title: "Use the full command",
          text: "The package `sitecms` does not exist on npm. Always use the command of your package, for example `npx sitecms-astro init`.",
        },
      ],
    },
    {
      id: "install",
      heading: "How do I install sitecms-next (Next.js)?",
      blocks: [
        {
          type: "p",
          text: "Create an account and a site in the panel, copy the API key, and run this in the project root, where `package.json` is:",
        },
        { type: "code", lang: "bash", code: INIT_COMMAND },
        {
          type: "p",
          text: "The command checks the key against sitecms before it writes anything, saves `CMS_API_KEY` in `.env.local` (and makes sure `.gitignore` covers it), installs `sitecms-next` if it is missing, creates the routes and the config file, and adds `\"prebuild\": \"sitecms-next sync\"` to `package.json`. It can be run again: existing routes and config are never overwritten. `app/layout.tsx` and `next.config` are never touched.",
        },
        {
          type: "tip",
          title: "About the snippets",
          text: "The code on this page is the same code as in the Swedish documentation. Field labels, help texts and comments inside the snippets are in Swedish because the example is written for a Swedish editor. Replace them with your own.",
        },
      ],
    },
    {
      id: "env",
      heading: "Which environment variables do I need?",
      blocks: [
        {
          type: "p",
          text: `Only \`CMS_API_KEY\`. It decides which site the content is read from and verifies the webhook. Put it in \`.env.local\` and in the environment of your host (Vercel, Netlify, Cloudflare, Render or your own server). Nuxt reads \`.env\` instead of \`.env.local\`. \`CMS_API_URL\` is optional and defaults to \`${DEFAULT_CMS_URL}\`.`,
        },
      ],
    },
    {
      id: "config",
      heading: "How do I declare the editable fields?",
      blocks: [
        {
          type: "p",
          text: "List the pages and fields the customer may edit in `sitecms.config.ts`. Field types for pages are `text`, `richtext` (Markdown, also delivered as HTML) and `image` (URL plus alt text). Custom content types have more field types, described [below](#collections). Give each field a label, a help text and a default with today's content.",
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
          text: `Every request made by sitecms-next is tagged with the cache tag \`sitecms\`. When the customer saves (or publishes, if the site has draft mode), sitecms sends a signed POST to your revalidate route (\`${REVALIDATE_ROUTE_PATH}\`), which clears the tag. The next visitor gets the new content. \`init\` creates the route for you:`,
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
          text: "When the customer edits a page in the panel, the real site is shown in an iframe beside the fields and updates as they type, before anything is saved. Clicking a marked element jumps to its field. It needs sitecms-next 0.4 or later. Unsaved changes live in a short-lived session and are visible only in the preview. If the site has draft mode, the preview also shows saved drafts, so the customer can check a change before publishing it.",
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
      id: "astro",
      heading: "How do I connect an Astro site?",
      blocks: [
        {
          type: "p",
          text: `\`sitecms-astro\` needs ${EN_FRAMEWORK_REQUIRES.astro}. Run the init command in the project root. It checks the key, saves \`CMS_API_KEY\` in \`.env.local\`, installs the package, adds \`sitecms()\` to \`integrations\` in \`astro.config\`, creates \`sitecms.config.ts\` and adds \`"prebuild": "sitecms-astro sync"\` to \`package.json\`. The routes for revalidation, preview and analytics are added by the integration, not written into your project.`,
        },
        { type: "code", lang: "bash", code: "npx sitecms-astro init" },
        {
          type: "code",
          lang: "astro",
          filename: "src/pages/index.astro",
          code: `---
import { getContent, text, editable } from "sitecms-astro";

// { request: Astro } lets the page show unsaved changes in the panel's live preview.
const content = await getContent({ request: Astro });
---
<h1 {...editable("home", "hero.title")}>{text(content, "home", "hero.title", "Welcome")}</h1>`,
        },
        {
          type: "p",
          text: "Call it in the frontmatter, in an endpoint or in middleware, never in a client script. Astro builds statically by default, and most of sitecms works then, but three things need pages or routes that render on request, which means an adapter: live preview, visitor statistics and an instant refresh when the customer saves. On a fully static site without an adapter, paste a deploy hook URL from your host as the revalidate URL under Integration, and the site is rebuilt each time the customer saves or publishes.",
        },
      ],
    },
    {
      id: "nuxt",
      heading: "How do I connect a Nuxt site?",
      blocks: [
        {
          type: "p",
          text: `\`sitecms-nuxt\` needs ${EN_FRAMEWORK_REQUIRES.nuxt} and Node 20.19 or later (on Node 22, 22.12 or later). Nuxt 3 is not supported. The init command saves \`CMS_API_KEY\` in \`.env\` (Nuxt reads \`.env\`, not \`.env.local\`), adds the module to \`modules\` in \`nuxt.config.ts\`, creates \`sitecms.config.ts\` and adds \`prebuild\` and \`pregenerate\` scripts that run the sync. The module adds the revalidate, events and preview routes itself.`,
        },
        { type: "code", lang: "bash", code: "npx sitecms-nuxt init" },
        {
          type: "code",
          lang: "vue",
          filename: "pages/index.vue",
          code: `<script setup lang="ts">
import { text } from "sitecms-nuxt/helpers";

const { data: content } = await useSitecmsContent();
</script>

<template>
  <h1 v-if="content" v-bind="editable('home', 'hero.title')">{{ text(content, "home", "hero.title", "Welcome") }}</h1>
</template>`,
        },
        {
          type: "p",
          text: "The composables are `useSitecmsContent()`, `useSitecmsPosts()`, `useSitecmsPost(slug)`, `useSitecmsEntries(key)` and `useSitecmsEntry(key, slug)`. They run on the server through the module's own server route, so the API key never reaches the browser. The helpers (`text`, `image`, `block`, `seo`) are imported from `sitecms-nuxt/helpers`. The revalidate webhook clears the Nitro cache, and content from the composables is cached for 60 seconds unless you change `cacheSeconds`.",
        },
      ],
    },
    {
      id: "sveltekit",
      heading: "How do I connect a SvelteKit site?",
      blocks: [
        {
          type: "p",
          text: `\`sitecms-sveltekit\` needs ${EN_FRAMEWORK_REQUIRES.sveltekit}. The init command saves \`CMS_API_KEY\` in \`.env.local\`, installs the package, creates three small endpoints under \`src/routes/api/sitecms/\` (revalidate, events, preview) and \`src/hooks.server.ts\` with \`sitecmsHandle\` if they are missing, creates \`sitecms.config.ts\` and adds the \`prebuild\` sync. It never overwrites existing files.`,
        },
        { type: "code", lang: "bash", code: "npx sitecms-sveltekit init" },
        {
          type: "code",
          lang: "ts",
          filename: "src/routes/+page.server.ts",
          code: `import { sitecms } from "sitecms-sveltekit/server";

export const load = async (event) => {
  const cms = sitecms(event); // reads CMS_API_KEY, takes the preview token from the request
  return { content: await cms.getContent() };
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
          text: "Everything that calls `sitecms(event)` belongs in server code, so the key never reaches the browser. A page that renders on every request shows a change as soon as it is saved or published. A prerendered page (`prerender = true`) is baked in at build time, so set `SITECMS_DEPLOY_HOOK_URL` to a deploy hook and the revalidate endpoint rebuilds the site. Live preview works only on pages that render on request.",
        },
      ],
    },
    {
      id: "javascript",
      heading: "How do I connect a site without a framework package?",
      blocks: [
        {
          type: "p",
          text: "`sitecms-js` is the core the other packages are built on: a typed client with no dependencies, the helpers, webhook verification, route handlers that take a web-standard `Request` and return a `Response`, and the CLI. It runs on Node 18.17 or later and in other runtimes that support Web Crypto. Use it for a plain Node server, Deno, Bun, Cloudflare Workers or any framework that has no package of its own.",
        },
        { type: "code", lang: "bash", code: "npx sitecms-js init <api-key>" },
        {
          type: "code",
          lang: "ts",
          code: `import { createSitecms, text } from "sitecms-js";

const cms = createSitecms(); // reads CMS_API_KEY
const content = await cms.getContent();

text(content, "home", "hero.title"); // "Welcome"
const posts = await cms.getPosts(); // published posts, newest first`,
        },
        {
          type: "p",
          text: "The handlers in `sitecms-js/server` (`handleRevalidateWebhook`, `handlePreview`, `handleEvents`) cover the revalidate webhook, live preview and visitor statistics. Where there is no `process.env`, such as Cloudflare Workers, pass the values explicitly: `createSitecms({ apiKey: env.CMS_API_KEY })`.",
        },
      ],
    },
    {
      id: "rest-api",
      heading: "Can I use the REST API directly?",
      blocks: [
        {
          type: "p",
          text: `Yes, from any server. The API is at \`${DEFAULT_CMS_URL}${SITE_API_PATH}\` and is authenticated with an \`x-api-key\` header. Use it on the server only. To rebuild a site when the customer saves or publishes, paste a deploy hook URL from your host (${DEPLOY_HOOK_HOSTS.map((h) => h.name).join(", ")}) as the revalidate URL under Integration.`,
        },
        { type: "code", lang: "bash", code: `curl -s -H "x-api-key: $CMS_API_KEY" ${DEFAULT_CMS_URL}${SITE_API_PATH}/content` },
        {
          type: "table",
          head: ["Endpoint", "Returns"],
          rows: [
            ["`GET /content`", "The whole site: `{ site, pages, services, seo }`"],
            ["`GET /posts`", "Published posts, newest first, without body text"],
            ["`GET /posts/{slug}`", "One post with `body` (Markdown) and `bodyHtml`, or 404"],
            ["`GET /collections`", "The custom content types and how many entries each has"],
            ["`GET /collections/{key}?limit=&offset=`", "Published entries of one collection, with `total`, `limit` and `offset`"],
            ["`GET /collections/{key}/{slugOrId}`", "One entry, or 404"],
            ["`GET /health`", "Checks the key and shows the site and the last sync"],
          ],
        },
        { type: "p", text: "The full API reference is in the [Swedish documentation](/docs#api); the endpoints and JSON shapes are the same." },
      ],
    },
    {
      id: "collections",
      heading: "How do I add custom content types (collections)?",
      blocks: [
        {
          type: "p",
          text: `Declare a collection under \`collections\` in \`sitecms.config.ts\`, for example team members or case studies, and run \`sync\` (it runs before each build). The sync sends schema version 2 and creates the collection in sitecms. The customer then gets a menu entry for it in the panel with a list, search, create and edit, and drag-and-drop ordering if \`sortable\` is on. Limits: ${LIMITS.collections} collections per site, ${LIMITS.fields} fields per collection and ${entries} entries per collection. Field types: ${COLLECTION_FIELD_TYPE_KEYS.map((k) => `\`${k}\``).join(", ")}.`,
        },
        {
          type: "code",
          lang: "ts",
          filename: "sitecms.config.ts",
          code: `import { defineConfig } from "sitecms-js"; // or your framework package

export default defineConfig({
  pages: [{ slug: "home", title: "Home", blocks: [{ key: "hero.title", label: "Heading" }] }],
  collections: [
    {
      key: "team",
      label: "Team",
      singular: "Team member",
      titleField: "name",
      slug: true,
      sortable: true,
      fields: [
        { key: "name", type: "text", label: "Name", required: true },
        { key: "portrait", type: "image", label: "Portrait" },
        { key: "bio", type: "richtext", label: "About" },
        { key: "department", type: "select", label: "Department", options: ["Sales", "Support"] },
      ],
    },
  ],
});`,
        },
        {
          type: "code",
          lang: "ts",
          code: `const team = await cms.getEntries("team", { limit: 20 }); // published entries, limit 1 to 200
const anna = await cms.getEntry("team", "anna"); // slug or id, or null`,
        },
        {
          type: "p",
          text: "An entry is `{ id, slug, title, sortOrder, publishedAt, updatedAt, data }`. Every visible field is in `data`, and `null` when empty: rich text as `{ value, html }`, images as `{ value, alt }`, numbers as numbers, booleans as true or false, everything else as strings. Only published entries are returned. The sync never overwrites the customer's entries. A field that you remove from the config is hidden but its data stays until you run `sync --prune`. There are no relations between collections.",
        },
      ],
    },
    {
      id: "locales",
      heading: "How do I fetch content in another language?",
      blocks: [
        {
          type: "p",
          text: `The owner adds languages under Settings in the panel, up to ${LIMITS.locales} per site including the default language, and the customer translates field by field. On the API side, add \`?locale=<code>\` to the content, posts or collections request, or set \`locale\` on the client. Codes follow BCP-47, such as \`en\`, \`en-GB\` or \`zh-Hant\`.`,
        },
        {
          type: "code",
          lang: "ts",
          code: `const en = await getContent({ locale: "en" }); // ?locale=en on this call
const cms = createSitecms({ locale: "en" }); // or for every call`,
        },
        { type: "code", lang: "bash", code: `curl -s -H "x-api-key: $CMS_API_KEY" "${DEFAULT_CMS_URL}${SITE_API_PATH}/content?locale=en"` },
        {
          type: "ul",
          items: [
            "Without `?locale=` the response is exactly what it was before, in the default language.",
            "With a language, the response also has `locale`, `locales` and `defaultLocale`.",
            "A field with no translation is filled from the default language. Blocks are marked `fallback: true`, and services, SEO entries and posts get `fallback` and `fallbackFields`.",
            "An unknown language gives `400` with `{ \"error\": …, \"code\": \"locale_unknown\" }`.",
            "Images, numbers, dates, booleans, slugs and the values of select fields are shared between languages. The option labels of select fields are not translated, but the stored value is stable, so the site can translate the label itself.",
          ],
        },
        {
          type: "warning",
          title: "Routing and hreflang are yours",
          text: "sitecms delivers the content per language. The language switcher, the URL structure (`/en/...`) and the hreflang tags on the customer's site are built by the developer. The panel's own language is separate: Swedish or English.",
        },
      ],
    },
    {
      id: "drafts",
      heading: "What do drafts and scheduled publishing mean for the integration?",
      blocks: [
        {
          type: "p",
          text: "Nothing changes in your code. The owner chooses draft mode per site under Settings: new sites have it on, existing sites have it off. With it off, Save goes live at once. With it on, Save stores a draft, and the API returns only published content until someone publishes, immediately or at a scheduled time. The revalidate webhook fires when something goes live, whichever way it got there.",
        },
        {
          type: "ul",
          items: [
            "Live preview in the panel shows saved drafts and unsaved changes, for pages. It uses a short-lived preview token that the package handles for you.",
            "Posts and collection entries cannot be previewed on the customer's own site, because their endpoints take no preview token. Drafts of them are visible in the panel only.",
            "Scheduled drafts are published at the chosen time, within a minute or so. A locked site does not publish them until it is unlocked. A site is locked when the trial or subscription has ended and the account does not fit the free Hobby level (one site, one member).",
            `Version history keeps the ${LIMITS.revisionCount} latest versions of each item and everything from the last ${LIMITS.revisionDays} days.`,
          ],
        },
      ],
    },
    {
      id: "cli",
      heading: "Which CLI commands are there?",
      blocks: [
        {
          type: "p",
          text: "Every package has a command with its own name: `sitecms-next`, `sitecms-astro`, `sitecms-nuxt`, `sitecms-sveltekit` and `sitecms-js`. They take the same subcommands.",
        },
        {
          type: "table",
          head: ["Command", "What it does"],
          rows: [
            ["`init [key]`", "Verifies the key, saves `CMS_API_KEY`, installs the package, creates the config and files the framework needs, and adds the `prebuild` sync. Safe to run again: it never overwrites your config."],
            ["`sync [--prune]`", "Sends `sitecms.config` to sitecms. Missing pages, fields and collections are created and the customer's content is never overwritten. `--prune` removes what you deleted from the config."],
            ["`check`", "Verifies the key and shows the webhook status."],
            ["`doctor`", "Goes through Node, the package, the key, the config, the connection and the webhook."],
            ["`pull`", "Prints the structure stored in sitecms as JSON."],
          ],
        },
        {
          type: "p",
          text: "When the trial or subscription has ended and the account does not fit the free Hobby level (one site, one member), the panel is locked and `sync` skips the sync with a warning and still exits with code 0, so the build goes through.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "How do I connect a site to sitecms?",
      a: `Run the init command for your framework in the project root (for example \`${INIT_COMMAND}\`), paste in the API key from the panel, add \`CMS_API_KEY\` where the site is hosted and deploy. Then read content on the server with \`getContent()\`.`,
    },
    {
      q: "Which frameworks and versions work?",
      a: `${FRAMEWORKS.map((f) => `${f.pkg} for ${f.key === "js" ? "plain JavaScript" : EN_FRAMEWORK_NAMES[f.key]} (${f.key === "js" ? "no framework needed" : EN_FRAMEWORK_REQUIRES[f.key]})`).join("; ")}. The framework packages depend only on the core package sitecms-js, which has no dependencies.`,
    },
    {
      q: "Do changes need a new deploy?",
      a: "Not on a site that renders on the server. Saving in the panel (or publishing, if the site has draft mode) triggers a signed webhook that clears the cache, so the site shows the change within seconds. A fully static site needs a deploy hook that rebuilds it.",
    },
    {
      q: "How do I fetch another language?",
      a: "Add `?locale=en` to the content, posts or collections request, or set `locale` on the client. Fields without a translation come back in the default language, marked `fallback`. An unknown language gives 400 with the code `locale_unknown`.",
    },
    {
      q: "How do I read custom content types?",
      a: "Declare them under `collections` in `sitecms.config.ts`, run `sync`, and read them with `getEntries(key)` and `getEntry(key, slugOrId)`, or over the REST API at `/api/v1/site/collections`.",
    },
    {
      q: "Does the analytics need a cookie banner?",
      a: "The built-in analytics sets no cookies and uses no local storage, so it does not need a cookie banner for itself. Your own legal assessment still applies to the rest of your site.",
    },
    {
      q: "Is this the complete documentation?",
      a: "This page is a condensed English version. The complete reference, including every API endpoint and the webhook signature format, is in the Swedish documentation.",
    },
  ],
  sources: FRAMEWORKS.map((f) => ({ title: `${f.pkg} on npm`, url: `https://www.npmjs.com/package/${f.pkg}` })),
  related: [
    { href: "/en", label: "sitecms in English" },
    { href: "/en/frameworks", label: "Frameworks", note: "Packages, requirements and a quick start for each." },
    { href: "/en/features", label: "Every feature" },
    { href: "/en/pricing", label: "Pricing" },
    { href: "/en/compare", label: "Compare with other CMSs" },
    { href: "/docs", label: "Full documentation (Swedish)" },
  ],
  cta,
};


export const EN_FEATURES: ContentPage = {
  slug: "en/features",
  lang: "en",
  pair: { sv: "/funktioner", en: "/en/features" },
  title: "sitecms features: drafts, languages, roles",
  h1: "What can sitecms do? Every feature, with limits",
  description:
    "The sitecms features and their limits: drafts and publishing, scheduling, version history, up to 10 languages, custom content types, custom roles, frameworks.",
  eyebrow: "Features",
  schema: "WebPage",
  answer: `sitecms lets the business owner edit texts, images, posts, services and SEO on their own website. Release 1.0 adds drafts and publishing, scheduled publishing, version history, up to ${LIMITS.locales} languages per site, custom content types, custom roles and packages for five frameworks. Every feature is in every plan, and the panel is in Swedish or English.`,
  published: "2026-12-01",
  modified: "2026-12-28",
  sections: [
    {
      id: "overview",
      heading: "Which features does sitecms have?",
      blocks: [
        {
          type: "table",
          caption: "The limits are read from the code and are the same in every plan.",
          head: ["Feature", "In short", "Limit"],
          rows: [
            ["Drafts and publishing", "Changes are saved as drafts and go live when someone publishes. Chosen per site.", "New sites have it on, existing sites off"],
            ["Scheduled publishing", "A draft goes live at a chosen time, within a minute or so.", "2 minutes to 1 year ahead"],
            ["Version history", "Every publication is a version that can be compared and restored.", `${LIMITS.revisionCount} latest versions and everything from the last ${LIMITS.revisionDays} days, per item`],
            ["Multiple languages", "Content is translated field by field and fetched with `?locale=`.", `${LIMITS.locales} languages per site`],
            ["Custom content types", "The developer declares collections such as team members or case studies.", `${LIMITS.collections} collections, ${LIMITS.fields} fields each, ${entries} entries per collection`],
            ["Roles and permissions", "The owner builds roles from separate permissions.", `${LIMITS.roles} custom roles, ${LIMITS.permissions} permissions`],
            ["Frameworks", "One npm package per framework, set up with one command.", "Next.js, Astro, Nuxt, SvelteKit and plain JavaScript"],
          ],
        },
        {
          type: "tip",
          title: "Read this first",
          text: "The panel is in Swedish or English. \"Multiple languages\" means that the content of the customer's website can be translated. It is separate from the language of the panel.",
        },
      ],
    },
    {
      id: "drafts",
      heading: "How do drafts and publishing work?",
      blocks: [
        {
          type: "p",
          text: "Draft mode is a setting per site that the owner turns on or off. New sites have it on. Sites that existed before release 1.0 have it off and keep behaving as before until the owner changes it.",
        },
        {
          type: "ul",
          items: [
            "**Draft mode off:** Save goes live immediately. Each save is also stored as a version in the history.",
            "**Draft mode on:** Save stores a draft, and the site keeps showing the published version. The save bar offers Publish, Schedule and Discard. Publishing applies the draft, stores a version and sends the revalidate webhook to the site.",
            "Drafts exist for pages, posts, services, SEO titles and descriptions, entries in custom content types and translations. A new post is created unpublished.",
            "Live preview in the panel shows saved drafts and unsaved changes on the real site, but only drafts of the pages the signed-in member's role may edit.",
            "If someone else published in the meantime, publishing shows a conflict with the choices to publish anyway or to see the difference.",
            "If the owner turns draft mode off while drafts remain, the owner chooses to publish all of them or to discard all of them.",
          ],
        },
        {
          type: "p",
          text: "A role without the permission to publish can save drafts and ask for publishing. Everyone who may publish sees the request in the overview and gets an email: at most one per item and hour, and at most 10 per user and hour.",
        },
        {
          type: "warning",
          title: "Limits",
          text: "Deleting a page, post, SEO entry or content entry is immediate and is not a draft. Posts and entries cannot be previewed on the customer's own site, only pages can. Drafts of posts and entries are visible in the panel.",
        },
      ],
    },
    {
      id: "scheduling",
      heading: "How does scheduled publishing work?",
      blocks: [
        {
          type: "p",
          text: "Instead of publishing now, the editor picks a date and time (Swedish time in the panel) and the draft goes live then, within a minute or so. The time must be at least 2 minutes ahead and at most one year ahead. A scheduled draft can be cancelled until it has been published.",
        },
        {
          type: "ul",
          items: [
            "A job is started at the scheduled time and publishes everything that is due. Any request to the content, posts or collections API and any panel load for the site also publishes due drafts first, so a due draft goes out even if the job is delayed.",
            "If a draft cannot be published when its time comes, for example because a required field in an entry is empty, the schedule is removed and the draft stays unpublished.",
            "If someone without the permission to publish saves a scheduled draft, the schedule is removed. Someone who may publish can keep editing it and the time stays.",
            "It works on drafts and on unpublished posts and entries. Scheduling needs the permission to publish.",
            "A site is locked when the trial or subscription has ended and the account does not fit the free Hobby level (one site, one member). A locked site does not publish scheduled drafts, which stay in place and are published once the site is unlocked.",
            "Scheduled publishing goes ahead even if someone else published in the meantime, because the editor asked for it explicitly.",
          ],
        },
      ],
    },
    {
      id: "history",
      heading: "How does version history work?",
      blocks: [
        {
          type: "p",
          text: `Every time something goes live, sitecms stores a version: a publication, a direct save on a site without draft mode, a scheduled publication or a restore. For each item the ${LIMITS.revisionCount} latest versions are kept, plus every version from the last ${LIMITS.revisionDays} days. Older versions are removed by a daily job.`,
        },
        {
          type: "ul",
          items: [
            "The History button on pages, posts, services, SEO entries, content entries and translations lists who changed what and when.",
            "A version can be compared field by field with the current one.",
            "Restore: on a site with draft mode the version becomes a draft, otherwise it is published at once as a new version.",
            "The first change to an item after the upgrade stores its earlier state as a version, so the state before the first change can be restored.",
            "Restoring needs the permission `history.restore`, and publishing rights where a restore goes live directly.",
          ],
        },
        {
          type: "p",
          text: "The Undo button in the activity log still works as before and now writes a version too.",
        },
      ],
    },
    {
      id: "languages",
      heading: "How do multiple languages work?",
      blocks: [
        {
          type: "p",
          text: `A site can have up to ${LIMITS.locales} languages, including the default language. The owner adds languages under Settings. The default language is Swedish unless the owner changes it, and it cannot be changed while translations exist. Language codes follow BCP-47, for example \`en\`, \`en-GB\`, \`zh-Hant\` or \`es-419\`.`,
        },
        {
          type: "ul",
          items: [
            "The customer translates by hand, field by field. sitecms does not translate automatically. A language switcher in the editor shows the default-language text beside each field, and the overview counts how many fields are translated.",
            "Translated: text and image alt text in page fields, titles, excerpts, body text and cover image alt text of posts, titles, descriptions and prices of services, SEO titles and descriptions, and text and rich text fields in content entries.",
            "Shared between languages: image files, numbers, dates, yes/no values, select values, links, slugs, order and visibility. Page titles, collection names, field labels and the option labels of select fields are not translated.",
            "Drafts, scheduling, history and live preview all work per language.",
            "The API returns one language at a time with `?locale=`. A missing translation is filled from the default language and marked `fallback`. An unknown language gives 400 with the code `locale_unknown`. Without the parameter nothing changes.",
          ],
        },
        {
          type: "warning",
          title: "What is up to the developer",
          text: "Routing, the language switcher and hreflang tags on the customer's site are built by the developer. sitecms delivers the content. The panel the customer edits in is in Swedish or English.",
        },
      ],
    },
    {
      id: "content-types",
      heading: "How do custom content types work?",
      blocks: [
        {
          type: "p",
          text: `The developer declares collections in \`sitecms.config.ts\`, for example team members, case studies or opening hours per branch. Each collection gets its own menu entry in the panel. The limits are ${LIMITS.collections} collections per site, ${LIMITS.fields} fields per collection and ${entries} entries per collection.`,
        },
        {
          type: "ul",
          items: [
            `Field types: ${COLLECTION_FIELD_TYPE_KEYS.join(", ")} (select takes a list of options).`,
            "Entries can have a slug, and the collection can be sortable, with drag-and-drop ordering in the panel.",
            "The customer lists, searches, creates, edits, publishes, unpublishes and deletes entries. Drafts, scheduling, history and translations work for entries too.",
            "The API has three endpoints: the list of collections, the published entries of one collection (`limit` 1 to 200, default 100, with `offset`), and one entry by slug or id.",
            "The sync never overwrites the customer's entries. A field removed from the config is hidden and its data stays until `sync --prune`.",
          ],
        },
        {
          type: "warning",
          title: "Limits",
          text: "There are no relations between content types, and there is no GraphQL API. The customer cannot create new content types, only the developer can. Deleting an entry is immediate and asks for confirmation.",
        },
      ],
    },
    {
      id: "roles",
      heading: "How do roles and permissions work?",
      blocks: [
        {
          type: "p",
          text: `There are two fixed roles, Owner and Editor. The Editor has all ${LIMITS.permissions} permissions, so existing editors notice no difference. On top of them the owner can create up to ${LIMITS.roles} custom roles per site and build each one from the permissions below. The number of editors is unlimited.`,
        },
        {
          type: "table",
          head: ["Permission", "Allows"],
          rows: [
            ["`pages.edit`", "Edit pages, all of them or a chosen list"],
            ["`posts.edit`", "Edit posts"],
            ["`services.edit`", "Edit services and prices"],
            ["`seo.edit`", "Edit SEO titles and descriptions"],
            ["`media.manage`", "Manage the media library"],
            ["`collections.edit`", "Edit content types, all of them or a chosen list"],
            ["`content.publish`", "Publish, schedule and unpublish"],
            ["`quotes.view`", "See quote requests"],
            ["`quotes.manage`", "Change status of and delete quote requests (needs `quotes.view`)"],
            ["`traffic.view`", "See visitor statistics"],
            ["`history.restore`", "Restore earlier versions"],
          ],
        },
        {
          type: "ul",
          items: [
            "Settings, members, roles, the integration, the site structure and billing belong to the owner and can never be given to a custom role.",
            "A role without `content.publish` can save drafts and request publishing, which needs draft mode. On a site without draft mode, Save goes live, so the role form warns that such a role also needs `content.publish`.",
            "Invitations and role changes choose between Owner, Editor and the site's own roles. A role that is in use cannot be deleted until its members have been moved.",
            "The menu hides what a role may not do, and the server refuses it as well, whatever route is used.",
          ],
        },
      ],
    },
    {
      id: "frameworks",
      heading: "Which frameworks work with sitecms?",
      blocks: [
        {
          type: "p",
          text: `There is an npm package for ${enFrameworkList()}, each set up with one command and one environment variable. The details and a quick start for each are on the [frameworks page](/en/frameworks).`,
        },
      ],
    },
    {
      id: "not-included",
      heading: "What does sitecms not do?",
      blocks: [{ type: "ul", items: [...EN_LIMITS] }],
    },
  ],
  faq: [
    { q: "Do the new features cost extra?", a: "No. Every feature is in every plan. The plans differ only in the number of sites." },
    {
      q: "Does sitecms support multiple languages?",
      a: `Yes. A site can have up to ${LIMITS.locales} languages, translated field by field in the panel and fetched with \`?locale=\`. The panel itself is only in Swedish and English, and routing and hreflang on the customer's site are the developer's job.`,
    },
    {
      q: "Are there drafts?",
      a: "Yes, with draft mode, which the owner turns on or off per site. New sites have it on and existing sites have it off. With it on, Save stores a draft and the change goes live when someone publishes it.",
    },
    {
      q: "Can I schedule a post to go live later?",
      a: "Yes. Pick a time between 2 minutes and one year ahead. The post is published at that time, within a minute or so.",
    },
    {
      q: "How long is the version history kept?",
      a: `Each item keeps its ${LIMITS.revisionCount} latest versions and every version from the last ${LIMITS.revisionDays} days.`,
    },
    {
      q: "Can I create my own content types?",
      a: `Yes, the developer can. Up to ${LIMITS.collections} collections per site with up to ${LIMITS.fields} fields each and ${entries} entries per collection. There are no relations between content types.`,
    },
    {
      q: "Can a team member be limited to writing posts?",
      a: "Yes, on a site with draft mode. Create a role with only `posts.edit`. It can write posts, save drafts and request publishing. Add `content.publish` if it should also be allowed to publish; without draft mode the role needs it to save at all.",
    },
    {
      q: "Is there an English interface?",
      a: "Yes. The panel, sign-up, login and account emails are in Swedish and English. Support is in Swedish.",
    },
  ],
  related: [
    { href: "/en/frameworks", label: "Frameworks", note: "Packages, requirements and a quick start." },
    { href: "/en/docs", label: "Documentation", note: "Integration guide with languages, collections and drafts." },
    { href: "/en/pricing", label: "Pricing" },
    { href: "/en/what-is-sitecms", label: "What is sitecms? Key facts" },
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
    "sitecms has npm packages for Next.js, Astro, Nuxt and SvelteKit, and sitecms-js for plain JavaScript. Versions, requirements, init commands and a quick start.",
  eyebrow: "Frameworks",
  schema: "Article",
  answer: `sitecms has one npm package per framework: ${FRAMEWORKS.map((f) => `${f.pkg} for ${f.key === "js" ? "plain JavaScript" : EN_FRAMEWORK_NAMES[f.key]}`).join(", ")}. Each package is a typed client that is set up with one command, for example \`npx sitecms-astro init\`, and the environment variable CMS_API_KEY. All of them are MIT-licensed.`,
  published: "2026-12-01",
  modified: "2026-12-22",
  sections: [
    {
      id: "packages",
      heading: "Which package should I use?",
      blocks: [
        {
          type: "table",
          head: ["Framework", "Package", "Version", "Requirements", "Set up with"],
          rows: FRAMEWORKS.map((f) => [
            EN_FRAMEWORK_NAMES[f.key],
            `\`${f.pkg}\``,
            f.version,
            `${EN_FRAMEWORK_REQUIRES[f.key]}. Node ${f.node} or later`,
            `\`${f.init}\``,
          ]),
        },
        {
          type: "p",
          text: "Run the init command in the project root, where `package.json` is, and paste in the API key from the Integration page of the site in the panel. You can also pass the key on the command line: `npx sitecms-astro init <key>`. The command checks the key before it writes anything, saves `CMS_API_KEY`, installs the package, creates a `sitecms.config` file and adds a `prebuild` script that syncs the fields. It can be run again and never overwrites your config. Then add `CMS_API_KEY` as an environment variable where the site is hosted and deploy.",
        },
        {
          type: "warning",
          title: "Use the full command",
          text: "The package `sitecms` does not exist on npm. Always use the command of your package, for example `npx sitecms-next init`, never `npx sitecms` on its own.",
        },
        {
          type: "p",
          text: "All the packages give you the same things: a typed client for content, posts and collections, `?locale=` support, helpers (`text`, `image`, `block`, `seo`, `editable`), the revalidate webhook, live preview in the panel, cookie-free visitor statistics, quote requests and the CLI. The four framework packages depend only on `sitecms-js`, which has no dependencies.",
        },
      ],
    },
    {
      id: "nextjs",
      heading: "How do I start with Next.js?",
      blocks: [
        {
          type: "p",
          text: `Next.js ${NEXT_MIN_VERSION} or later with the App Router, and Node 18.17 or later. The init command also creates the revalidate, preview and events routes as files in \`app/api/sitecms/\`.`,
        },
        { type: "code", lang: "bash", code: "npx sitecms-next init" },
        {
          type: "code",
          lang: "tsx",
          filename: "app/page.tsx",
          code: `import { getContent, text } from "sitecms-next";

export default async function Home() {
  const content = await getContent();
  return <h1>{text(content, "home", "hero.title", "Welcome")}</h1>;
}`,
        },
        { type: "p", text: "Read content in server components only. Saving in the panel, or publishing on a site with draft mode, clears the cache tag `sitecms`, so the page updates without a deploy." },
        { type: "p", text: "Who it fits, what the package covers, limits and pricing: [headless CMS for Next.js](/en/nextjs-cms)." },
      ],
    },
    {
      id: "astro",
      heading: "How do I start with Astro?",
      blocks: [
        {
          type: "p",
          text: "Astro 5 or later and Node 18.17.1 or later. The init command adds `sitecms()` to `integrations` in `astro.config`, and the integration adds the revalidate, events and preview routes, so nothing is written into `src/pages`.",
        },
        { type: "code", lang: "bash", code: "npx sitecms-astro init" },
        {
          type: "code",
          lang: "astro",
          filename: "src/pages/index.astro",
          code: `---
import { getContent, text } from "sitecms-astro";
const content = await getContent({ request: Astro });
---
<h1>{text(content, "home", "hero.title", "Welcome")}</h1>`,
        },
        {
          type: "p",
          text: "Astro builds statically by default. Live preview, visitor statistics and the instant refresh need an adapter so that pages and routes render on request. A fully static site without an adapter is rebuilt through a deploy hook that you paste in as the revalidate URL in the panel.",
        },
        { type: "p", text: "Who it fits, static versus server output, limits and pricing: [headless CMS for Astro](/en/astro-cms)." },
      ],
    },
    {
      id: "nuxt",
      heading: "How do I start with Nuxt?",
      blocks: [
        {
          type: "p",
          text: "Nuxt 4 and Node 20.19 or later (on Node 22, 22.12 or later). Nuxt 3 is not supported. The init command saves the key in `.env`, which Nuxt reads, and adds `sitecms-nuxt` to `modules` in `nuxt.config.ts`. The module adds the routes itself.",
        },
        { type: "code", lang: "bash", code: "npx sitecms-nuxt init" },
        {
          type: "code",
          lang: "vue",
          filename: "pages/index.vue",
          code: `<script setup lang="ts">
import { text } from "sitecms-nuxt/helpers";
const { data: content } = await useSitecmsContent();
</script>

<template>
  <h1 v-if="content">{{ text(content, "home", "hero.title", "Welcome") }}</h1>
</template>`,
        },
        { type: "p", text: "The content is fetched on the server through a route of the module itself, so the API key never reaches the browser." },
        { type: "p", text: "Who it fits, caching on serverless, limits and pricing: [headless CMS for Nuxt](/en/nuxt-cms)." },
      ],
    },
    {
      id: "sveltekit",
      heading: "How do I start with SvelteKit?",
      blocks: [
        {
          type: "p",
          text: "SvelteKit 2 or 3 with Svelte 5, and Node 18.17 or later for the package and the CLI (SvelteKit 3 itself needs a newer Node). The init command creates three small endpoints under `src/routes/api/sitecms/` and a `src/hooks.server.ts` with `sitecmsHandle`, unless they exist; in SvelteKit 3 it also creates `src/env.ts`.",
        },
        { type: "code", lang: "bash", code: "npx sitecms-sveltekit init" },
        {
          type: "code",
          lang: "ts",
          filename: "src/routes/+page.server.ts",
          code: `import { sitecms } from "sitecms-sveltekit/server";

export const load = async (event) => ({ content: await sitecms(event).getContent() });`,
        },
        {
          type: "code",
          lang: "svelte",
          filename: "src/routes/+page.svelte",
          code: `<script lang="ts">
  import { text } from "sitecms-sveltekit";
  let { data } = $props();
</script>

<h1>{text(data.content, "home", "hero.title", "Welcome")}</h1>`,
        },
        {
          type: "p",
          text: "A page that renders on every request shows a change as soon as it is saved or published. A prerendered page is baked in at build time and needs a deploy hook (`SITECMS_DEPLOY_HOOK_URL`) to be rebuilt.",
        },
        { type: "p", text: "Who it fits, each adapter, limits and pricing: [headless CMS for SvelteKit](/en/sveltekit-cms)." },
      ],
    },
    {
      id: "javascript",
      heading: "How do I start without a framework?",
      blocks: [
        {
          type: "p",
          text: "`sitecms-js` is the core that the other four are built on. It needs no framework and runs on Node 18.17 or later, and in runtimes with Web Crypto such as Deno, Bun and Cloudflare Workers. It includes route handlers that take a web-standard `Request` and return a `Response`.",
        },
        { type: "code", lang: "bash", code: "npx sitecms-js init <api-key>" },
        {
          type: "code",
          lang: "ts",
          code: `import { createSitecms, text } from "sitecms-js";

const cms = createSitecms(); // reads CMS_API_KEY
const content = await cms.getContent();
console.log(text(content, "home", "hero.title"));`,
        },
        { type: "p", text: "Where there is no `process.env`, pass the key explicitly: `createSitecms({ apiKey: env.CMS_API_KEY })`." },
      ],
    },
    {
      id: "limits",
      heading: "What should I know before I choose?",
      blocks: [
        {
          type: "ul",
          items: [
            "The panel is in Swedish or English whichever framework you use. Support is in Swedish.",
            "Routing, language switcher and hreflang tags on the customer's site are the developer's job, for every framework.",
            `Current versions: ${FRAMEWORKS.map((f) => `${f.pkg} ${f.version}`).join(", ")}. Four of the five are at 0.1, so expect changes.`,
            "sitecms is offered as a hosted service and cannot be run on your own server.",
            "Not covered by a package? The REST API works from any server, and a deploy hook rebuilds a static site when the customer saves or publishes.",
          ],
        },
      ],
    },
  ],
  faq: [
    {
      q: "Does sitecms work without a framework?",
      a: "Yes. The core package sitecms-js is a client without dependencies that the other packages are built on, and the REST API can be called directly from the server.",
    },
    {
      q: "Which frameworks does sitecms support?",
      a: `${FRAMEWORKS.map((f) => `${EN_FRAMEWORK_NAMES[f.key]} (${f.pkg}, ${f.key === "js" ? "no framework needed" : EN_FRAMEWORK_REQUIRES[f.key]})`).join("; ")}.`,
    },
    {
      q: "Which command sets sitecms up?",
      a: `${FRAMEWORKS.map((f) => `\`${f.init}\``).join(", ")}, depending on the framework. There is no package called \`sitecms\`.`,
    },
    {
      q: "Does sitecms work with Nuxt 3?",
      a: "No. sitecms-nuxt needs Nuxt 4.",
    },
    {
      q: "Does it work with a fully static site?",
      a: "Yes, for reading content at build time. A static site cannot receive the revalidate webhook, so a deploy hook from your host rebuilds it when the customer saves or publishes. Live preview and visitor statistics need pages or routes that render on request.",
    },
  ],
  sources: FRAMEWORKS.map((f) => ({ title: `${f.pkg} on npm`, url: `https://www.npmjs.com/package/${f.pkg}` })),
  related: [
    ...EN_FRAMEWORK_PAGES.map((p) => ({ href: `/${p.slug}`, label: p.h1 })),
    { href: "/en/features", label: "Every feature" },
    { href: "/en/docs", label: "Documentation" },
    { href: "/en/pricing", label: "Pricing" },
  ],
  cta,
};

export const EN_PAGES: ContentPage[] = [EN_HOME, EN_WHAT_IS, EN_DOCS, EN_FEATURES, EN_FRAMEWORKS, ...EN_FRAMEWORK_PAGES];
