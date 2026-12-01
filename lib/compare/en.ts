import { TRIAL_DAYS } from "../billing/plans";
import { EN_LIMITS, EN_PRICE_NOTE, enPlanSummary } from "../en/facts";
import { FRAMEWORKS, INIT_CMD, LIMITS, NEXT_MIN_VERSION } from "../site-facts";
import type { CompareEntry } from "./types";

/**
 * Engelska jämförelser. Fakta om konkurrenterna är återanvända från de svenska
 * filerna i lib/compare/content (verifierade mot deras egna sajter, se
 * `reviewed`) och översatta. Ändras ett påstående där ska det ändras här också.
 * sitecms-kolumnen speglar lib/compare/us.ts.
 */

const n = (x: number) => x.toLocaleString("en-GB");
const adapterVersion = FRAMEWORKS.find((f) => f.key === "astro")?.version ?? "0.1.0";

const US = {
  type: "A hosted service (SaaS) with an editing panel. The npm packages are MIT-licensed, but the service itself cannot be run on your own server.",
  pricing: `Price per account by number of sites: ${enPlanSummary()}. ${EN_PRICE_NOTE} Trial: ${TRIAL_DAYS} days free without a card. Every feature is in every plan, and editors cost nothing extra.`,
  edit: "Structured fields per page (text, rich text, image with alt text), posts, services with prices, SEO per page and entries in custom content types. The editor cannot change the layout. With draft mode, changes are saved as drafts until someone publishes them.",
  nextjs: `Its own package, sitecms-next (Next.js ${NEXT_MIN_VERSION} or later with the App Router): \`${INIT_CMD}\` and one environment variable connect the site. There are also packages for Astro, Nuxt, SvelteKit and plain JavaScript.`,
  preview:
    "Live preview of pages: the real site is shown next to the fields, shows the draft and updates as the editor types. Click-to-edit on marked elements. With Astro, Nuxt, SvelteKit and plain JavaScript the page has to be rendered on the server per request, not prerendered. Posts and entries in custom content types cannot be previewed on the customer's site.",
  i18n: `Up to ${LIMITS.locales} languages per site. Text is translated field by field in the panel, and the API returns one language with \`?locale=\` and falls back to the default language where a translation is missing. Images, numbers and select values are shared between languages. Routing and hreflang on the site are built by the developer, and the panel is in Swedish.`,
  model: `Pages with fields, posts and services, plus custom content types (collections) that the developer declares in the config: at most ${LIMITS.collections} collections, ${LIMITS.fields} fields per collection and ${n(LIMITS.entries)} entries per collection. The field types are text, rich text, image, number, yes/no, date, select and URL. No relations between content types.`,
  drafts: "Draft mode is chosen per site (on for new sites). Changes are then saved as drafts and appear on the site only when someone publishes them. A draft can be scheduled up to a year ahead and is published at the chosen time, with a delay of a few minutes.",
  history: `Every change that goes live is saved as a version that can be compared field by field and restored. The latest ${LIMITS.revisionCount} versions and all versions from the last ${LIMITS.revisionDays} days are kept, in every plan.`,
  roles: `Owner and editor, plus up to ${LIMITS.roles} custom roles per site built from ${LIMITS.permissions} permissions, for example only certain pages or collections, or saving drafts without the right to publish. Settings, members and billing stay with the owner. Unlimited editors.`,
  api: "A REST API for pages, posts, services and custom content types, with `?locale=` for languages. No GraphQL.",
  ops: "No operations for you. The developer only runs the customer's website.",
  update:
    "The change shows within seconds of the customer saving, or publishing if the site has draft mode. The panel calls the site's revalidate route, so no new deploy is needed. A fully static site has to be rebuilt, for example through a deploy hook.",
};

/** Same list as EN_LIMITS in lib/en/facts.ts (one English truth, mirror of US_LIMITS). */
export const US_LIMITS_EN = EN_LIMITS;

const sanity: CompareEntry = {
  slug: "sanity",
  name: "Sanity",
  title: "sitecms or Sanity",
  h1: "sitecms or Sanity: an honest comparison for Next.js sites",
  description:
    "Sanity or sitecms for a Next.js site? Pricing model, editing, visual preview and multiple languages, and when Sanity is the stronger choice.",
  published: "2026-11-30",
  modified: "2026-12-01",
  reviewed: "2026-12-01",
  answer:
    "Choose Sanity if you need a flexible content model with relations, the GROQ query language or click-in-the-page editing on a larger site. Choose sitecms if you want a ready-made panel for text, images, news, prices and simpler custom content types on a small site, with drafts, history and multiple languages at a fixed price per site. Sanity can do almost anything, but you build more yourself.",
  summary: "A headless CMS run as a service. The editing environment, Sanity Studio, is a React app that you customise in code and can embed in your Next.js app.",
  pricingModel: "A plan per account with a price per user seat, plus usage-based charges above the limits of the paid plan. There is a free plan with caps.",
  bestFor: "Teams that want to model content freely in code, query it with GROQ and build their own editing environment and visual editing.",
  officialUrl: "https://www.sanity.io/",
  pricingUrl: "https://www.sanity.io/pricing",
  rows: [
    { aspect: "What it is", them: "A headless CMS as a service. The Studio is a React app that you configure in code.", us: US.type },
    {
      aspect: "Pricing model",
      them: "A free plan with caps on users and documents, among other things. The paid plan is priced per user seat and has usage-based add-ons. See their pricing page for current amounts.",
      us: US.pricing,
    },
    { aspect: "How the editor works", them: "Sanity Studio with fields the developer defines in code. It can be embedded as a route in Next.js.", us: US.edit },
    {
      aspect: "Drafts and version history",
      them: "Documents have a draft and a published version. History is kept for different lengths of time depending on plan: 3 days on the free plan, 90 days on Growth and 365 days or a custom period on Enterprise.",
      us: `${US.drafts} ${US.history}`,
    },
    {
      aspect: "Preview",
      them: "The Presentation tool shows the site in an iframe, with live updates and click-to-edit overlays through draft mode.",
      us: US.preview,
    },
    { aspect: "Next.js", them: "Documented integration for the App Router, including visual editing.", us: US.nextjs },
    {
      aspect: "Multiple languages",
      them: "Supported by structuring language data in the documents, either per field or per document. Plugins exist for both.",
      us: US.i18n,
    },
    { aspect: "Flexibility", them: "Very high. You model your own content types and query them with the GROQ query language.", us: US.model },
  ],
  chooseThem: [
    "You need relations between content types, or more collections, fields and entries than the sitecms limits allow.",
    "You want to query content with a query language (GROQ) rather than a REST API.",
    "Editors should click straight in the page and see the change live, and you are prepared to set that up.",
    "Several teams or many editors work in the same content, and you need a system built for large editorial teams.",
    "You want to build your own editing environment in React.",
    "Your editors need an interface in English or another language than Swedish.",
  ],
  chooseUs: [
    "The site is small and the customer needs to change text, images, news and prices.",
    "You want a ready-made panel without modelling schemas and building a studio.",
    "You want drafts, version history and multiple languages in every plan, without history getting shorter on a cheaper plan.",
    "You want a fixed price per site instead of a price per user seat plus usage.",
    "The customer is not technical and you want as few and clear fields as possible.",
  ],
  sections: [
    {
      id: "effort",
      heading: "How much work is it to get started?",
      blocks: [
        {
          type: "p",
          text: "With Sanity you build the content model and the studio in code, which gives great freedom but takes time. With sitecms you declare the fields in a config file, run one command and get the panel ready-made. You get less freedom, but also less to maintain.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Is Sanity free?",
      a: "There is a free plan with caps on users and documents, among other things. The paid plan is priced per user seat per month and can have usage-based add-ons. Check the current limits on Sanity's pricing page.",
    },
    {
      q: "Does sitecms have visual editing like Sanity?",
      a: "sitecms has live preview, where the site is shown next to the fields and updates as the editor types, plus click-to-edit on marked elements. Sanity has a broader toolbox for this, but needs more setup.",
    },
    {
      q: "Can I move from Sanity to sitecms?",
      a: `Yes, if your content fits the sitecms model: pages with fields, posts, services and custom content types without relations. If your content relies on references between documents, GROQ queries or more than ${LIMITS.locales} languages it does not fit, and you should stay.`,
    },
    {
      q: "Which is cheapest for a small site?",
      a: "It depends on the number of users and how much traffic the site has. Both have a low or free entry level, but the pricing models differ: Sanity counts per seat and usage, sitecms per site.",
    },
    {
      q: "Does sitecms have drafts and version history like Sanity?",
      a: `Yes. With draft mode, changes appear only when someone publishes them, and the version history keeps the latest ${LIMITS.revisionCount} versions and all versions from the last ${LIMITS.revisionDays} days, in every plan. In Sanity, how long history is kept depends on the plan, from 3 days on the free plan.`,
    },
  ],
  sources: [
    { title: "Sanity – Pricing", url: "https://www.sanity.io/pricing" },
    { title: "Sanity – Embedding Sanity Studio in Next.js", url: "https://www.sanity.io/docs/nextjs/embedding-sanity-studio-in-nextjs" },
    { title: "Sanity – Visual Editing with Next.js App Router", url: "https://www.sanity.io/docs/nextjs/visual-editing-with-next-js-app-router" },
    { title: "Sanity – Reference type", url: "https://www.sanity.io/docs/studio/reference-type" },
    { title: "Sanity – History experience", url: "https://www.sanity.io/docs/content-lake/history-experience" },
    { title: "Sanity – Localization", url: "https://www.sanity.io/docs/studio/localization" },
  ],
};

const payload: CompareEntry = {
  slug: "payload",
  name: "Payload",
  title: "sitecms or Payload",
  h1: "sitecms or Payload: a CMS inside your Next.js app, or as a service?",
  description:
    "Payload or sitecms for a Next.js site? Your own database and operations against a ready-made service, plus live preview, languages and when Payload is better.",
  published: "2026-11-30",
  modified: "2026-12-01",
  reviewed: "2026-12-01",
  answer:
    "Choose Payload if you want a complete, open CMS that runs inside your own Next.js app with your own database, relations and access rules in code. Choose sitecms if you want to avoid the database, operations and upgrades and want a ready-made panel with drafts, version history, multiple languages and roles, also for Astro, Nuxt or SvelteKit. Payload gives more control, sitecms gives less to maintain.",
  summary: "An open CMS under the MIT licence that installs straight into the /app folder of a Next.js app and runs with your own database.",
  pricingModel: "The software is free and open. You pay for database and hosting and spend time on operations and upgrades.",
  bestFor: "Developers who want to own the whole stack and run CMS and site in the same Next.js app.",
  officialUrl: "https://payloadcms.com/",
  pricingUrl: null,
  rows: [
    { aspect: "What it is", them: "An open CMS and app framework under MIT. Installs into the /app folder of a Next.js app.", us: US.type },
    { aspect: "Pricing model", them: "The software is free. You pay for database and hosting, and spend time on operations.", us: US.pricing },
    {
      aspect: "Operations and maintenance",
      them: "You run it yourself, with MongoDB, Postgres or SQLite. Payload requires certain Next.js versions, so upgrades need to be coordinated.",
      us: US.ops,
    },
    { aspect: "How the editor works", them: "An admin panel you configure in code, with your own content types and fields.", us: US.edit },
    {
      aspect: "Drafts and version history",
      them: "Versions keep a history of full copies of the document that can be compared and restored in the admin panel. With drafts enabled you control which documents are published and which are drafts.",
      us: `${US.drafts} ${US.history}`,
    },
    { aspect: "Preview", them: "Live Preview shows the site in an iframe in the admin panel and updates as you type.", us: US.preview },
    { aspect: "Next.js", them: "Native: CMS and site can live in the same app and deploy together.", us: US.nextjs },
    { aspect: "Multiple languages", them: "Built in, at field level, with no limit on the number of languages.", us: US.i18n },
  ],
  chooseThem: [
    "You want CMS and site to be one and the same Next.js app with one deploy.",
    "You need relations between content types, access rules in code, or more content types and fields than the sitecms limits allow.",
    `The site has to exist in more than ${LIMITS.locales} languages.`,
    "You want to own data and code fully and have someone who handles operations.",
    "Your editors need an interface in English or another language than Swedish.",
  ],
  chooseUs: [
    "You want to avoid the database, backups and version coordination between CMS and Next.js.",
    "The customer's site is small and the need is text, images, news and prices.",
    "You want to keep the CMS outside the customer's codebase so it does not affect Next.js upgrades.",
    "The site is built with Astro, Nuxt or SvelteKit rather than Next.js.",
    "You want a fixed price per site.",
  ],
  sections: [
    {
      id: "same-app",
      heading: "What does it mean that the CMS lives in the same app?",
      blocks: [
        {
          type: "p",
          text: "With Payload the admin panel becomes part of your Next.js app. That gives few moving parts on the outside, but you are responsible for the database, and Payload's installation guide says that only certain Next.js versions work. With sitecms the panel is hosted by us and the site talks to it over an API, so the Next.js version is only constrained by sitecms-next (version 14.2 or later).",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Is Payload free?",
      a: "Yes, the software is open source under the MIT licence. You pay for database and hosting, and spend your own time on operations and upgrades.",
    },
    {
      q: "Can Payload and sitecms be used on the same site?",
      a: "There is no reason to, since both solve the same thing. Pick one depending on whether you want to run the CMS yourself.",
    },
    {
      q: "Is sitecms simpler for the customer than Payload?",
      a: "The customer's view in sitecms has few fields and is built for non-technical editors. Payload's panel can be made just as simple, but that is something the developer builds and configures.",
    },
    {
      q: "What if I want several languages later?",
      a: `sitecms supports up to ${LIMITS.locales} languages per site, translated field by field with the default language as fallback where a translation is missing. If you need more languages than that, or want to control localisation entirely in code, Payload fits better: its localisation is built in at field level with no limit on the number of languages.`,
    },
  ],
  sources: [
    { title: "Payload – GitHub", url: "https://github.com/payloadcms/payload" },
    { title: "Payload – Installation", url: "https://payloadcms.com/docs/getting-started/installation" },
    { title: "Payload – Live Preview", url: "https://payloadcms.com/docs/live-preview/overview" },
    { title: "Payload – Versions", url: "https://payloadcms.com/docs/versions/overview" },
    { title: "Payload – Localization", url: "https://payloadcms.com/docs/configuration/localization" },
  ],
};

const strapi: CompareEntry = {
  slug: "strapi",
  name: "Strapi",
  title: "sitecms or Strapi",
  h1: "sitecms or Strapi: a self-hosted CMS or a ready-made service?",
  description:
    "Strapi or sitecms? The difference between a CMS you run yourself and a managed service: pricing, operations, multiple languages and preview.",
  published: "2026-11-30",
  modified: "2026-12-01",
  reviewed: "2026-11-30",
  answer:
    "Choose Strapi if you want to own and run your CMS yourself, model content types with relations or use GraphQL. Choose sitecms if you would rather not run anything and want a ready-made panel with drafts, version history, multiple languages and custom roles for a site built with Next.js, Astro, Nuxt, SvelteKit or plain JavaScript. Strapi's cost is operations and your time, sitecms's cost is a monthly fee per site.",
  summary:
    "A CMS you install and run yourself. The Community edition is free under the MIT licence, and paid editions add things like live preview and content history.",
  pricingModel:
    "A free Community edition that you run yourself. The paid editions have a fixed monthly fee plus a fee per user, and Enterprise is quoted. Strapi Cloud is a separate hosting service.",
  bestFor: "Developers who want to deploy and own their CMS, with custom content types, relations and GraphQL.",
  officialUrl: "https://strapi.io/",
  pricingUrl: "https://strapi.io/pricing-cms",
  rows: [
    { aspect: "What it is", them: "A CMS you install and run yourself. The Community edition is open source under MIT.", us: US.type },
    {
      aspect: "Pricing model",
      them: "Community is free. Paid self-hosted editions charge a fixed monthly fee plus a fee per user, Enterprise is quoted. Hosting and operations come on top, unless you choose Strapi Cloud.",
      us: US.pricing,
    },
    {
      aspect: "Operations and maintenance",
      them: "You run it yourself or host on Strapi Cloud, a hosting platform for Strapi projects. Updates and backups are your responsibility when you self-host.",
      us: US.ops,
    },
    { aspect: "How the editor works", them: "An admin panel with content types you build in the Content-Type Builder. Role-based access is included in Community.", us: US.edit },
    { aspect: "Roles", them: "Role-based access is included in Community.", us: US.roles },
    { aspect: "Version history", them: "Content history is not in Community but in the paid editions, according to their pricing page.", us: US.history },
    { aspect: "Preview", them: "Live Preview is not in Community. It is in the paid editions according to their pricing page.", us: US.preview },
    { aspect: "API", them: "REST and GraphQL.", us: US.api },
    { aspect: "Multiple languages", them: "Internationalisation is a free feature, off by default and enabled per content type.", us: US.i18n },
  ],
  chooseThem: [
    "You want to run and own the CMS yourself, for data reasons or to avoid a monthly fee.",
    "You need custom content types and relations between them.",
    "You want to use GraphQL.",
    "The project is bigger than a small business site and the team can handle operations.",
    "Your editors need an interface in English or another language than Swedish.",
  ],
  chooseUs: [
    "You do not want to run, update and back up a CMS for every customer.",
    "The site is a small site where the customer changes text, images, news and prices.",
    "You want live preview and version history without upgrading to a paid edition.",
    "You want a simple, fixed price per site.",
  ],
  sections: [],
  faq: [
    {
      q: "Is Strapi free?",
      a: "The Community edition is free and released under the MIT licence, but you run it yourself. Features such as live preview and content history are in the paid editions according to Strapi's pricing page.",
    },
    {
      q: "What is the difference between Strapi and Strapi Cloud?",
      a: "Strapi is the CMS software. Strapi Cloud is a hosting platform where you can run your Strapi project without deploying it yourself. It is not the same as a ready-made SaaS version of the CMS.",
    },
    {
      q: "Is sitecms cheaper than Strapi?",
      a: "It depends on what you count. Strapi Community costs nothing in licence fees, but you pay for a server and your time. sitecms costs a monthly fee per site and needs no operations from you.",
    },
    {
      q: "Can I run sitecms myself on my own server?",
      a: "No. sitecms is offered as a service and cannot be run on your own server. The npm packages are MIT-licensed, but the panel and the API are run by us. If self-hosting is a requirement, Strapi fits better.",
    },
  ],
  sources: [
    { title: "Strapi – Pricing (CMS)", url: "https://strapi.io/pricing-cms" },
    { title: "Strapi – Pricing (self-hosted)", url: "https://strapi.io/pricing-self-hosted" },
    { title: "Strapi Docs – Internationalization", url: "https://docs.strapi.io/cms/features/internationalization" },
    { title: "Strapi Docs – Cloud fundamentals", url: "https://docs.strapi.io/cloud/cloud-fundamentals" },
  ],
};

const contentful: CompareEntry = {
  slug: "contentful",
  name: "Contentful",
  title: "sitecms or Contentful",
  h1: "sitecms or Contentful: which CMS fits a small site?",
  description:
    "Contentful or sitecms? A usage-based model with add-ons against a fixed price per site, multiple languages, preview and when Contentful fits better.",
  published: "2026-11-30",
  modified: "2026-12-01",
  reviewed: "2026-11-30",
  answer:
    "Choose Contentful if you build for a larger organisation with many editors, content used in several channels and needs for workflows and support. Choose sitecms if you have a small site and want a simple panel with drafts, version history, multiple languages and custom roles at a fixed price per site. Contentful is an enterprise platform, sitecms is a tool for small business sites.",
  summary: "A headless CMS as a service, with a free plan, a paid middle plan and Enterprise, and with usage-based limits on calls and bandwidth.",
  pricingModel:
    "Platform plans with caps on users, languages and usage, where the paid plans allow going over for a fee. Add-ons such as extra spaces and AI features are priced separately.",
  bestFor: "Larger organisations with several teams, content in many channels and needs for workflows and support.",
  officialUrl: "https://www.contentful.com/",
  pricingUrl: "https://www.contentful.com/pricing/",
  rows: [
    { aspect: "What it is", them: "A headless CMS as a service, built for content that is used in many channels.", us: US.type },
    {
      aspect: "Pricing model",
      them: "Platform plans with caps on users, languages and API usage. The free plan has hard caps, the paid plans can be exceeded for a fee. See their pricing page for amounts.",
      us: US.pricing,
    },
    { aspect: "How the editor works", them: "Content is modelled as content types and entries. The editor works in Contentful's web app.", us: US.edit },
    {
      aspect: "Preview",
      them: "Live preview and live updates, documented also for the Next.js App Router, but with known limitations in how data is fetched.",
      us: US.preview,
    },
    { aspect: "Next.js", them: "A documented integration, but you build fetching, caching and preview yourself.", us: US.nextjs },
    {
      aspect: "Multiple languages",
      them: "Built in: localisation at field level, several language versions of the same entry. The number of languages is limited by plan.",
      us: US.i18n,
    },
    { aspect: "Flexibility", them: "High. Custom content types and relations.", us: US.model },
  ],
  chooseThem: [
    "The content has to be modelled with relations between content types.",
    "Many editors and several teams collaborate, with workflows and roles.",
    "The content is used in several places, not just on one site.",
    "The organisation requires support and service level agreements.",
    "Your editors need an interface in English or another language than Swedish.",
  ],
  chooseUs: [
    "It is a small business site built with Next.js, Astro, Nuxt, SvelteKit or plain JavaScript.",
    "You want multiple languages without the number of languages depending on the plan.",
    "You want a ready-made panel instead of modelling content from scratch.",
    "You want a fixed, low price per site and an unlimited number of editors.",
  ],
  sections: [],
  faq: [
    {
      q: "Is Contentful free?",
      a: "There is a free plan with hard caps on users, languages and API calls, according to their pricing page. The paid plans have other caps and can be exceeded for a fee. Check the current figures with Contentful.",
    },
    {
      q: "Is Contentful too big for a small site?",
      a: "It can work technically, but it is built for bigger needs. For a small site with few pages you often get more flexibility and more to set up than you need.",
    },
    {
      q: "Does sitecms support several languages like Contentful?",
      a: `Yes, up to ${LIMITS.locales} languages per site in every plan, translated field by field with the default language as fallback. Contentful also has field-level localisation, where the number of languages is limited by plan. If you need more than ${LIMITS.locales} languages, or an editing panel in English, sitecms does not fit.`,
    },
    {
      q: "What does sitecms cost compared with Contentful?",
      a: "The prices are based on different models. sitecms has a fixed price per account by number of sites, and Contentful has platform plans with usage limits. Compare against your actual usage on Contentful's pricing page.",
    },
  ],
  sources: [
    { title: "Contentful – Pricing", url: "https://www.contentful.com/pricing/" },
    { title: "Contentful – Live updates", url: "https://www.contentful.com/developers/docs/tutorials/preview/live-updates" },
    { title: "Contentful – Locales", url: "https://www.contentful.com/developers/docs/concepts/locales/" },
  ],
};

const storyblok: CompareEntry = {
  slug: "storyblok",
  name: "Storyblok",
  title: "sitecms or Storyblok",
  h1: "sitecms or Storyblok: a visual editor or simple fields?",
  description:
    "Storyblok or sitecms? A visual editor against structured fields, plus pricing model, multiple languages and when Storyblok is the better choice.",
  published: "2026-12-01",
  modified: "2026-12-01",
  reviewed: "2026-11-30",
  answer:
    "Choose Storyblok if the editors should build and rearrange pages visually in an editor. Choose sitecms if the customer only needs to fill in text, images, news and prices in fixed fields on a small site built in code, for example with Astro, Nuxt, SvelteKit or Next.js. Storyblok is built for editorial work at page level, sitecms for simplicity.",
  summary:
    "A headless CMS as a service with a visual editor where the real site is shown in an iframe and can be clicked. The Visual Editor is included in every plan.",
  pricingModel:
    "Four tiers from a free plan to Premium and Elite. Some plans charge per extra user seat, and the limits on languages, traffic and API calls differ between tiers.",
  bestFor: "Editors who want to build and arrange pages visually from blocks the developer has prepared.",
  officialUrl: "https://www.storyblok.com/",
  pricingUrl: "https://www.storyblok.com/pricing",
  rows: [
    { aspect: "What it is", them: "A headless CMS as a service, focused on visual editing of pages.", us: US.type },
    {
      aspect: "Pricing model",
      them: "A free plan, two paid plans billed monthly or yearly, and Premium and Elite on quote. Limits on users, languages, traffic and API calls. See their pricing page.",
      us: US.pricing,
    },
    {
      aspect: "How the editor works",
      them: "The Visual Editor: the site is shown in an iframe and the editor clicks in it to open the right block in the editor. Pages are built from blocks.",
      us: US.edit,
    },
    {
      aspect: "Preview",
      them: "Included in every plan. The site has to be set up with Storyblok's library and a preview bridge, and the preview needs HTTPS.",
      us: US.preview,
    },
    { aspect: "Next.js", them: "Works with Next.js, but you build the components that correspond to Storyblok's blocks.", us: US.nextjs },
    { aspect: "Multiple languages", them: "Included in every plan. The number of languages is limited by plan, and the free plan has two.", us: US.i18n },
    { aspect: "Flexibility", them: "High. Blocks and components are modelled, and the editor combines them.", us: US.model },
  ],
  chooseThem: [
    "The editors should be able to build and move pages around themselves, not just fill in fields.",
    "The customer wants to click straight on the site to change it.",
    "Several editors work together with workflows.",
  ],
  chooseUs: [
    "You want the layout to be locked, so the customer can only change content.",
    "The site is small and you want a few clear fields instead of a page builder.",
    "You want a fixed price per site without a price per user.",
    "You want multiple languages without the number of languages depending on the plan.",
  ],
  sections: [
    {
      id: "free-pages-or-fixed-fields",
      heading: "Free-form pages or fixed fields?",
      blocks: [
        {
          type: "p",
          text: "The main difference is how much the editor is allowed to change. In Storyblok the editor builds pages from blocks the developer has prepared, which gives freedom but also more ways to make a page look odd. In sitecms there are only the fields the developer has exposed, so the layout is fixed. Which is better depends on the customer: a marketing department often wants the freedom, a hairdresser or a builder usually wants the safety.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Is Storyblok free?",
      a: "There is a free plan, Starter, which is described as limited and meant for testing and personal projects. It has limits on users and languages, among other things. See Storyblok's pricing page for the current limits.",
    },
    {
      q: "Does sitecms have a visual editor?",
      a: "Not a page builder. sitecms has live preview, where the site is shown next to the fields and updates as the editor types, and click-to-edit on marked elements. The editor does not rebuild pages.",
    },
    {
      q: "Can sitecms handle multiple languages like Storyblok?",
      a: `Yes, [up to ${LIMITS.locales} languages per site](/en/features#languages) in every plan. Storyblok has multiple languages in every plan, but the number of languages is limited by plan and the free plan has two. In sitecms the fields are translated, while the structure of the pages is the same in every language.`,
    },
    {
      q: "Which is simplest for a non-technical customer?",
      a: "For a customer who only changes text and prices, sitecms is simpler because there are fewer choices. For a customer who builds pages, Storyblok fits better.",
    },
  ],
  sources: [
    { title: "Storyblok – Pricing", url: "https://www.storyblok.com/pricing" },
    { title: "Storyblok – Visual Editor", url: "https://www.storyblok.com/docs/concepts/visual-editor" },
  ],
};

const prismic: CompareEntry = {
  slug: "prismic",
  name: "Prismic",
  title: "sitecms or Prismic",
  h1: "sitecms or Prismic: slices or fixed fields?",
  description:
    "Prismic or sitecms? Slices and the Page Builder against fixed fields: pricing per repository, multiple languages, preview and when Prismic fits better.",
  published: "2026-12-01",
  modified: "2026-12-01",
  reviewed: "2026-11-30",
  answer:
    "Choose Prismic if the editors should build pages from reusable sections (slices). Choose sitecms if the customer only needs to fill in fixed fields for text, images, news and prices on a small site built in code, at a fixed price per site. Prismic gives the editor more freedom, sitecms gives you fewer things to set up.",
  summary:
    "A headless CMS as a service where pages are built from slices: reusable sections that the developer defines and the editor puts together.",
  pricingModel:
    "One plan per repository, that is per workspace with its own content and users. The tiers raise the limits on users, languages, API calls and bandwidth. The free plan has hard caps, and some paid tiers let you exceed the limits for a fee.",
  bestFor: "Marketing teams who want to put pages together from sections themselves, often in several languages.",
  officialUrl: "https://prismic.io/",
  pricingUrl: "https://www.prismic.io/pricing",
  rows: [
    {
      aspect: "What it is",
      them: "A headless CMS as a service. Pages are built from slices, and each slice gets a React component in your code.",
      us: US.type,
    },
    {
      aspect: "Pricing model",
      them: "Priced per repository (a workspace with its own content and users). The tiers raise the limits on users, languages, API calls and bandwidth. The free plan has caps and is locked when they are exceeded, and some paid tiers allow going over for a fee. See their pricing page for amounts.",
      us: US.pricing,
    },
    {
      aspect: "How the editor works",
      them: "The editor builds pages from slices. The Page Builder shows live thumbnails of each slice while the content is written.",
      us: US.edit,
    },
    {
      aspect: "Preview",
      them: "Both a live preview (a route that renders individual slices) and a preview of the whole site with draft mode, documented for Next.js.",
      us: US.preview,
    },
    { aspect: "Next.js", them: "A documented integration built around the App Router, with automatically generated types.", us: US.nextjs },
    {
      aspect: "Multiple languages",
      them: "Supported in every plan. The number of languages is limited by tier. In the Next.js guide the language is a route segment (`app/[lang]`).",
      us: US.i18n,
    },
    { aspect: "Flexibility", them: "High for page layout: slices are unlimited in every plan, as are document types and files.", us: US.model },
  ],
  chooseThem: [
    "The editors should be able to build and change the structure of pages themselves, with sections such as hero, text and calls to action.",
    "You want a preview of individual sections while the content is being written.",
    "You are a marketing team with several users and want to pay per workspace.",
  ],
  chooseUs: [
    "The site is small and the customer only needs to change text, images, news and prices.",
    "You do not want the customer to be able to change the structure of the pages, only the content of fixed fields.",
    "You want an unlimited number of editors at a fixed price per site.",
    "You would rather not model slices and build components for them.",
  ],
  sections: [
    {
      id: "slices-or-fields",
      heading: "What is the difference between slices and fixed fields?",
      blocks: [
        {
          type: "p",
          text: "With Prismic the editor puts a page together from sections you have built, and can add, move and remove them. That gives freedom, but also a more complicated interface and more things that can change. With sitecms the page has fixed fields, such as heading, introduction and image, and the editor fills them in. It is less flexible and harder to get wrong.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Is Prismic free?",
      a: "There is a free plan with caps on users, languages, API calls and bandwidth, and projects are locked if they exceed it. The paid tiers raise the limits. Current limits and amounts are on Prismic's pricing page.",
    },
    {
      q: "Does Prismic have preview?",
      a: "Yes, preview is included in every plan according to their pricing page, both a live preview of slices and a preview of the whole site. sitecms also has live preview, but with fixed fields instead of slices.",
    },
    {
      q: "Does Prismic support multiple languages?",
      a: `Yes, in every plan, but the number of languages is limited by tier. sitecms has [up to ${LIMITS.locales} languages per site](/en/features#languages) in every plan.`,
    },
    {
      q: "Can I move from Prismic to sitecms?",
      a: "Yes, if the content fits fixed fields, posts, services and custom content types. Pages built from slices do not fit, because the editor in sitecms cannot change the structure of pages, and then you should stay. There is no automatic import.",
    },
  ],
  sources: [
    { title: "Prismic – Pricing", url: "https://www.prismic.io/pricing" },
    { title: "Prismic Docs – Next.js", url: "https://www.prismic.io/docs/nextjs" },
  ],
};

const datocms: CompareEntry = {
  slug: "datocms",
  name: "DatoCMS",
  title: "sitecms or DatoCMS",
  h1: "sitecms or DatoCMS: a GraphQL CMS or a ready-made panel?",
  description:
    "DatoCMS or sitecms? A pricing model with add-ons and usage, GraphQL, languages and preview, and when DatoCMS fits better than a ready-made panel.",
  published: "2026-12-01",
  modified: "2026-12-01",
  reviewed: "2026-11-30",
  answer:
    "Choose DatoCMS if you want a flexible headless CMS with GraphQL and your own models, and are prepared to build fetching and preview yourself. Choose sitecms if you want a ready-made panel for text, images, news, prices and simpler custom content types on a small site, at a fixed price per site. DatoCMS is a building block, sitecms is a finished solution.",
  summary:
    "A headless CMS as a service with a GraphQL API for content, custom models and multiple languages, priced as a base plus add-ons by usage.",
  pricingModel:
    "The plans Free, Professional and Enterprise. Professional has a base that includes one project, with add-ons per project, editor, language and model and usage-based charges for records, bandwidth and API calls. Free has hard caps, while Professional has soft limits for a fee.",
  bestFor: "Developers and agencies who want a flexible, API-driven CMS with GraphQL and custom content models.",
  officialUrl: "https://www.datocms.com/",
  pricingUrl: "https://www.datocms.com/pricing",
  rows: [
    {
      aspect: "What it is",
      them: "A headless CMS as a service with a GraphQL Content Delivery API. Content is fetched with queries, for example through the package @datocms/cda-client.",
      us: US.type,
    },
    {
      aspect: "Pricing model",
      them: "Free, Professional and Enterprise. Professional has a base with one project, add-ons per project, editor, language and model, plus usage (records, bandwidth, API calls). Free has hard caps, Professional can be exceeded for a fee. See their pricing page for amounts.",
      us: US.pricing,
    },
    {
      aspect: "How the editor works",
      them: "The editors work in the DatoCMS web app with models the developer builds. The number of collaborators per project is set by the plan.",
      us: US.edit,
    },
    { aspect: "Preview", them: "The documentation has guides for Next.js draft mode, real-time updates and visual editing.", us: US.preview },
    { aspect: "Next.js", them: "The documentation is based on the App Router and shows fetching in server components.", us: US.nextjs },
    { aspect: "Multiple languages", them: "Languages (locales) are a quota in the plans, with more as add-ons.", us: US.i18n },
    {
      aspect: "Discounts",
      them: "Teachers, students and non-profits get 50 per cent off, and agency partners 30 per cent, according to their pricing page.",
      us: "No special discounts. Every feature is in every plan, and annual billing costs ten months instead of twelve.",
    },
  ],
  chooseThem: [
    "You want to fetch content with GraphQL and model your own content types.",
    "You want to build visual editing and draft mode, and have the time for it.",
    "You are prepared to calculate usage (records, bandwidth, API calls) to know the cost.",
  ],
  chooseUs: [
    "The site is small and the customer only needs to change text, images, news and prices.",
    "You want a ready-made panel without building models and fetching.",
    "You want a fixed price per site instead of a base plus add-ons and usage.",
    "You want an unlimited number of editors without a fee per editor.",
    "You want multiple languages and custom content types without add-ons per language and model.",
  ],
  sections: [],
  faq: [
    {
      q: "Is DatoCMS free?",
      a: "There is a free plan without a card, but with hard caps on records, bandwidth and API calls, among other things. If you go over, the service stops accepting more. The paid Professional plan has soft limits for a fee. See DatoCMS's pricing page for the current limits.",
    },
    {
      q: "Does DatoCMS use GraphQL?",
      a: "Yes, content is fetched through a GraphQL Content Delivery API. sitecms has a REST API and no GraphQL.",
    },
    {
      q: "Does DatoCMS support multiple languages?",
      a: `Yes, languages are a quota in the plans, with more as add-ons. sitecms has [up to ${LIMITS.locales} languages per site](/en/features#languages) at no extra cost.`,
    },
    {
      q: "What does DatoCMS cost compared with sitecms?",
      a: "The models differ: DatoCMS charges a base plus add-ons and usage, sitecms a fixed price per account by number of sites. Calculate with your actual usage on DatoCMS's pricing page.",
    },
  ],
  sources: [
    { title: "DatoCMS – Pricing", url: "https://www.datocms.com/pricing" },
    { title: "DatoCMS Docs – Next.js", url: "https://www.datocms.com/docs/next-js" },
  ],
};

const directus: CompareEntry = {
  slug: "directus",
  name: "Directus",
  title: "sitecms or Directus",
  h1: "sitecms or Directus: a database-driven backend or a ready-made CMS?",
  description:
    "Directus or sitecms? A backend on top of your own database against a ready-made CMS as a service: licence, operations, pricing and when Directus is stronger.",
  published: "2026-12-01",
  modified: "2026-12-01",
  reviewed: "2026-11-30",
  answer:
    "Choose Directus if you want a backend on top of your own database with REST and GraphQL, flows and role-based access, and can run it yourself or through their cloud service. Choose sitecms if you only need a ready-made panel for text, images, news and prices on a small site built in code. Directus is a backend to build on, sitecms is a finished solution.",
  summary:
    "A backend platform that connects to your database and provides REST and GraphQL APIs, an SDK, real-time, authentication, file handling, automations and a web interface for data.",
  pricingModel:
    "Can be run yourself with Docker, or as Directus Cloud. The cloud plans Core, Team and Enterprise are priced by the number of seats and collections, among other things, and the licence decides which limits and features are free.",
  bestFor: "Developers who want a data-driven backend on top of their own database, with their own models and access rules.",
  officialUrl: "https://directus.com/",
  pricingUrl: "https://directus.com/pricing",
  rows: [
    {
      aspect: "What it is",
      them: "A backend platform that connects to your database and provides REST and GraphQL, an SDK, real-time, authentication and file handling, with a Data Studio for the team.",
      us: US.type,
    },
    {
      aspect: "Licence",
      them: "Monospace Sustainable Core License (MSCL). According to the licence text, all use except competing use is allowed, and the software becomes available under GPL-3.0 four years after release. Their pages say that the core can be run without a licence, while higher limits and extra features need a paid licence.",
      us: "The npm packages are MIT-licensed. The service itself is closed, run by us, and cannot be run on your own server.",
    },
    {
      aspect: "Pricing model",
      them: "Free to run yourself (according to their FAQ). The cloud plans Core, Team and Enterprise are priced by seats, collections, flows and how long history is kept, among other things. Core has a cap of three seats. See their pricing page for amounts.",
      us: US.pricing,
    },
    {
      aspect: "Operations and maintenance",
      them: "Run it yourself with Docker, or use Directus Cloud, which is fully managed with automatic updates.",
      us: US.ops,
    },
    {
      aspect: "How the editor works",
      them: "Data Studio, a web app for managing content, files, users and dashboards, with access rules per role.",
      us: US.edit,
    },
    {
      aspect: "Version history",
      them: "How long history is kept in Directus Cloud is one of the things that differ between the cloud plans, according to their pricing page.",
      us: US.history,
    },
    { aspect: "API", them: "REST and GraphQL, plus an SDK and real-time.", us: US.api },
    { aspect: "Flexibility", them: "High. You connect it to your database and model collections and automations (Flows).", us: US.model },
  ],
  chooseThem: [
    "You want a backend on top of your own database, not just website content.",
    "You need GraphQL, real-time, automations or detailed access rules.",
    "You want to run everything yourself on your own infrastructure.",
    "The content is shared between a website, an app and other systems.",
  ],
  chooseUs: [
    "You would rather not run a database and a backend for every customer.",
    "The site is small and the customer only changes text, images, news and prices.",
    "You want a ready-made panel and a fixed price per site.",
    "You want a simple code and licence situation: MIT for the packages, a service for the rest.",
  ],
  sections: [],
  faq: [
    {
      q: "Is Directus free?",
      a: "According to the Directus FAQ, it is free to run yourself. The cloud service costs money, in the plans Core, Team and Enterprise. Their licence says that higher limits and extra features need a paid licence, so read it before you build something commercial.",
    },
    {
      q: "Which licence does Directus have?",
      a: "The Monospace Sustainable Core License (MSCL-1.0). According to the licence text, all use except competing use is allowed, and the software becomes available under GPL-3.0 four years after release. Read the licence yourself for your use.",
    },
    {
      q: "Is sitecms simpler than Directus?",
      a: "For a small business site, yes: sitecms is a ready-made panel with fields and custom content types that you declare in code. Directus is a broader backend that you configure and run, which gives more freedom but more to look after.",
    },
    {
      q: "Can Directus be used as the CMS for a website built in code?",
      a: "Yes, it provides REST and GraphQL APIs that a site can fetch from. You build fetching, caching and preview yourself.",
    },
  ],
  sources: [
    { title: "Directus – Pricing", url: "https://directus.com/pricing" },
    { title: "Directus Docs – Overview", url: "https://directus.com/docs/getting-started/overview" },
    { title: "Directus – License", url: "https://directus.com/license" },
  ],
};

const tinacms: CompareEntry = {
  slug: "tinacms",
  name: "TinaCMS",
  title: "sitecms or TinaCMS",
  h1: "sitecms or TinaCMS: a Git-based CMS or a hosted service?",
  description:
    "TinaCMS or sitecms? Content as files in your Git repository against a hosted CMS with an API: pricing, visual editing, operations and when TinaCMS fits better.",
  published: "2026-12-01",
  modified: "2026-12-01",
  reviewed: "2026-11-30",
  answer:
    "Choose TinaCMS if you want the content to live as files in your Git repository and be edited visually, with full control over the data. Choose sitecms if you want a ready-made panel where the content lives in a service and the site updates without a new deploy. TinaCMS makes the content part of the code, sitecms keeps it outside.",
  summary:
    "An open-source, Git-based headless CMS. When someone saves, a commit is made in your repository, and the content is stored as JSON, Markdown and MDX files.",
  pricingModel:
    "The software is open source. TinaCloud, the hosted backend, has the tiers Free, Team, Business and Enterprise, priced per project. The free tier has caps on users and bandwidth, and the higher tiers add more users, workflow and support. You can also host the backend yourself.",
  bestFor: "Developers who want content as files in Git, with visual editing on React sites.",
  officialUrl: "https://tina.io/",
  pricingUrl: "https://tina.io/pricing",
  rows: [
    {
      aspect: "What it is",
      them: "An open-source, Git-based headless CMS. Saving in the CMS creates a commit, and the content is JSON, Markdown and MDX files that you manage as code.",
      us: US.type,
    },
    {
      aspect: "Pricing model",
      them: "The software is open source. TinaCloud has the tiers Free, Team, Business and Enterprise, priced per project. The free tier has caps on users and bandwidth. See their pricing page for amounts.",
      us: US.pricing,
    },
    {
      aspect: "Where the content lives",
      them: "In your Git repository, without a database of its own. You can also host the backend yourself.",
      us: "With sitecms, fetched over the API. It is not in the customer's repository.",
    },
    { aspect: "How the editor works", them: "Visual editing on React sites, where the editor sees changes in real time.", us: US.edit },
    {
      aspect: "Update after a change",
      them: "The change becomes a commit. How quickly the site shows it depends on how it is built and deployed.",
      us: US.update,
    },
    { aspect: "Preview", them: "Visual editing in real time for React sites.", us: US.preview },
    { aspect: "Operations", them: "Use TinaCloud or host the backend yourself.", us: US.ops },
  ],
  chooseThem: [
    "You want the content to live as files in the repository and be versioned with the code.",
    "You want to be able to self-host the backend and not tie the content to a service.",
    "You want visual editing directly on the site.",
    "You are comfortable with a change becoming a commit and a new build.",
  ],
  chooseUs: [
    "You want the customer's changes to show on the site within seconds of saving, or of publishing on a site with draft mode, without a new build.",
    "The customer is not technical and should not have to deal with Git, and you want to keep content out of the customer's repository.",
    "You want a ready-made panel with fields, posts, services, custom content types and quote requests.",
    "You want drafts and version history in the panel, without the customer having to understand Git.",
    "You want a fixed price per site without a fee per user.",
  ],
  sections: [],
  faq: [
    {
      q: "Is TinaCMS free?",
      a: "The software is open source, and TinaCloud has a free tier for trying it out, with caps on users and bandwidth. The paid tiers are priced per project. See TinaCMS's pricing page for the current limits.",
    },
    {
      q: "Where is the content stored in TinaCMS?",
      a: "As JSON, Markdown and MDX files in your Git repository. According to Tina, this does not tie you to a proprietary database.",
    },
    {
      q: "Do changes show on the site right away?",
      a: "Every change becomes a commit in the repository, so it depends on how the site builds and deploys. With sitecms the site updates within seconds when the customer saves, or publishes if the site has draft mode, through revalidation and without a new build.",
    },
    {
      q: "Can I move from TinaCMS to sitecms?",
      a: "Yes, if the content fits pages with fields, posts, services and custom content types, but there is no automatic import. You declare the fields in the sitecms config and enter the content in the panel.",
    },
  ],
  sources: [
    { title: "TinaCMS – Pricing", url: "https://tina.io/pricing" },
    { title: "TinaCMS – Docs", url: "https://tina.io/docs/" },
  ],
};

const decap: CompareEntry = {
  slug: "decap-cms",
  name: "Decap CMS",
  title: "sitecms or Decap CMS",
  h1: "sitecms or Decap CMS: Git-based and free, or a hosted panel?",
  description:
    "Decap CMS or sitecms? A free Git-based CMS under the MIT licence against a hosted service: sign-in, operations, languages and when Decap fits better.",
  published: "2026-12-01",
  modified: "2026-12-01",
  reviewed: "2026-11-30",
  answer:
    "Choose Decap CMS if you want a free, open CMS where the content lives in your Git repository and you can set up authentication yourself. Choose sitecms if you want a ready-made panel without a Git account for the customer, where changes show within seconds when they are saved or published, and with quote requests. Decap costs nothing in licences but puts the work on you, sitecms costs a monthly fee and takes the work away.",
  summary:
    "An open, Git-based CMS under the MIT licence. It is a React app that you add to the site, and it saves content through GitHub, GitLab or Bitbucket.",
  pricingModel:
    "The software is free and open (MIT). You need a Git account and a way to sign in, and you build and run the rest yourself.",
  bestFor: "Developers who want a free, simple CMS for static sites where the content lives in Git.",
  officialUrl: "https://decapcms.org/",
  pricingUrl: null,
  rows: [
    {
      aspect: "What it is",
      them: "Open source for your Git workflow. A React app that you add to the site and connect to a backend, and that uses the GitHub, GitLab or Bitbucket API.",
      us: US.type,
    },
    { aspect: "Licence and price", them: "MIT licence. Free to use, but you are responsible for setup and operations.", us: US.pricing },
    {
      aspect: "How the editor signs in",
      them: "Through GitHub, GitLab or Bitbucket, with more backends such as Azure, Gitea/Forgejo and Git Gateway in the documentation. How well it suits non-technical editors depends on the backend you choose.",
      us: "The editor is invited by email and signs in to the panel. No Git account is needed.",
    },
    {
      aspect: "How the editor works",
      them: "An admin page on the site with fields that you define in a configuration file. An editorial workflow is available as a feature.",
      us: US.edit,
    },
    {
      aspect: "Update after a change",
      them: "The change becomes a commit in the repository. The site shows it once it has been built and deployed.",
      us: US.update,
    },
    {
      aspect: "Next.js",
      them: "There is a Next.js guide, and Decap is platform-agnostic and works with most static site generators.",
      us: US.nextjs,
    },
    { aspect: "Multiple languages", them: "The documentation has a configuration page for i18n support.", us: US.i18n },
  ],
  chooseThem: [
    "You want a free CMS under a common open-source licence and no subscription.",
    "The content should live as files in the repository and be versioned with the code.",
    "The editors are comfortable with, or already have, Git accounts.",
    "You have time to set up authentication and the build.",
  ],
  chooseUs: [
    "The customer should sign in with an email address and not need a Git account.",
    "You want changes to show within seconds when they are saved or published, without a new build.",
    "You want quote requests, visitor statistics and live preview ready-made.",
    "You want someone else to run the panel, and are prepared to pay a monthly fee per site.",
  ],
  sections: [],
  faq: [
    {
      q: "Is Decap CMS free?",
      a: "Yes, it is open source under the MIT licence. You pay nothing for the software, but you set up sign-in and the build yourself.",
    },
    {
      q: "How do I install Decap CMS?",
      a: "According to the introduction, you add two files to the site and connect the backend, either in your build or by linking to a CDN. How to configure fields and sign-in is described in their installation and configuration guides.",
    },
    {
      q: "Does Decap CMS work with static site generators?",
      a: "Decap is described as platform-agnostic and has a Next.js guide. Changes are saved as commits in the repository, so they show once the site has been built and deployed.",
    },
    {
      q: "Does the customer need a GitHub account to use Decap?",
      a: "Sign-in is based on providers such as GitHub, GitLab or Bitbucket, with more options in the documentation. In sitecms the customer is invited by email and needs no Git account.",
    },
  ],
  sources: [
    { title: "Decap CMS – Intro", url: "https://decapcms.org/docs/intro/" },
    { title: "Decap CMS", url: "https://decapcms.org/" },
  ],
};

export const EN_COMPARISONS: CompareEntry[] = [sanity, payload, strapi, contentful, storyblok, prismic, datocms, directus, tinacms, decap];

export function enCompareFor(slug: string): CompareEntry | undefined {
  return EN_COMPARISONS.find((c) => c.slug === slug);
}

export function latestEnComparisonDate(): string {
  return EN_COMPARISONS.map((c) => c.modified).sort().at(-1) ?? "2026-11-30";
}
