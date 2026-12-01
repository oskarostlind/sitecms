import { TRIAL_DAYS } from "../billing/plans";
import { EN_PRICE_NOTE, enPlanSummary } from "../en/facts";
import { INIT_CMD, NEXT_MIN_VERSION } from "../site-facts";
import type { CompareEntry } from "./types";

/**
 * Engelska jämförelser. Fakta om konkurrenterna är återanvända från de svenska
 * filerna i lib/compare/content (verifierade mot deras egna sajter 2026-11-30)
 * och översatta. Ändras ett påstående där ska det ändras här också.
 */

const US = {
  type: "A hosted service (SaaS) with an editing panel. The sitecms-next package is MIT-licensed, but the service itself cannot be run on your own server.",
  pricing: `Price per account by number of sites: ${enPlanSummary()}. ${EN_PRICE_NOTE} Trial: ${TRIAL_DAYS} days free without a card. Every feature is in every plan, and editors cost nothing extra.`,
  edit: "Structured fields per page (text, rich text, image with alt text), posts, services with prices and SEO per page. The editor cannot change the layout and can undo the last change.",
  nextjs: `Built for Next.js (${NEXT_MIN_VERSION} or later, App Router). \`${INIT_CMD}\` and one environment variable connect the site. Other frameworks read the content over the REST API.`,
  preview: "Live preview: the real site is shown next to the fields and updates as the editor types. Click-to-edit on marked elements.",
  i18n: "Not supported. One piece of content has one language.",
  model: "Fixed building blocks: pages with fields the developer declares in `sitecms.config.ts`, posts and services. No custom content types beyond that.",
  ops: "No operations for you. The developer only runs the customer's website.",
};

export const US_LIMITS_EN = [
  "Next.js with the App Router is the main supported path. Other frameworks have to build against the REST API themselves.",
  "No multiple language versions of the content, and the panel itself is in Swedish only.",
  "No drag-and-drop page builder. The editor fills in fields and the developer owns the layout.",
  "No custom content types. If you need to model something entirely your own, use a more flexible system.",
  "A young product with one developer behind it. There are no large customer cases or certifications to lean on, and support is in Swedish.",
];

const sanity: CompareEntry = {
  slug: "sanity",
  name: "Sanity",
  title: "sitecms or Sanity",
  h1: "sitecms or Sanity: an honest comparison for Next.js sites",
  description:
    "Sanity or sitecms for a Next.js site? Pricing model, editing, visual preview and multiple languages, and when Sanity is the stronger choice.",
  published: "2026-11-30",
  modified: "2026-11-30",
  reviewed: "2026-11-30",
  answer:
    "Choose Sanity if you need a flexible content model, several languages or click-in-the-page editing on a larger site. Choose sitecms if you want a ready-made panel for text, images, news and prices on a small Next.js site, at a fixed price per site. Sanity can do almost anything, but you build more yourself.",
  summary: "A headless CMS run as a service. The editing environment, Sanity Studio, is a React app that you customise in code and can embed in your Next.js app.",
  pricingModel: "A plan per account with a price per user seat, plus usage-based charges above the limits of the paid plan. There is a free plan with caps.",
  bestFor: "Teams that want to model their own content types, work in several languages or build visual editing.",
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
    "You need custom content types that are not pages, posts or services.",
    "The site has to exist in several languages.",
    "Editors should click straight in the page and see the change live, and you are prepared to set that up.",
    "Several teams or many editors work in the same content and you need more advanced roles.",
    "You want to build your own editing environment in React.",
  ],
  chooseUs: [
    "The site is small and the customer needs to change text, images, news and prices.",
    "You want a ready-made panel without modelling schemas and building a studio.",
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
      a: "Yes, if your content fits the sitecms building blocks: pages with fields, posts and services. If you have custom content types or several languages it does not fit, and you should stay.",
    },
    {
      q: "Which is cheapest for a small site?",
      a: "It depends on the number of users and how much traffic the site has. Both have a low or free entry level, but the pricing models differ: Sanity counts per seat and usage, sitecms per site.",
    },
  ],
  sources: [
    { title: "Sanity – Pricing", url: "https://www.sanity.io/pricing" },
    { title: "Sanity – Embedding Sanity Studio in Next.js", url: "https://www.sanity.io/docs/nextjs/embedding-sanity-studio-in-nextjs" },
    { title: "Sanity – Visual Editing with Next.js App Router", url: "https://www.sanity.io/docs/nextjs/visual-editing-with-next-js-app-router" },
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
  modified: "2026-11-30",
  reviewed: "2026-11-30",
  answer:
    "Choose Payload if you want a complete, open CMS that runs inside your own Next.js app with your own database, several languages and custom content types. Choose sitecms if you want to avoid the database, operations and upgrades and only need a ready-made panel for text, images, news and prices. Payload gives more control, sitecms gives less to maintain.",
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
    { aspect: "Preview", them: "Live Preview shows the site in an iframe in the admin panel and updates as you type.", us: US.preview },
    { aspect: "Next.js", them: "Native: CMS and site can live in the same app and deploy together.", us: US.nextjs },
    { aspect: "Multiple languages", them: "Built in, at field level, with no limit on the number of languages.", us: US.i18n },
  ],
  chooseThem: [
    "You want CMS and site to be one and the same Next.js app with one deploy.",
    "You need custom content types, relations and access rules.",
    "The site has to exist in several languages.",
    "You want to own data and code fully and have someone who handles operations.",
  ],
  chooseUs: [
    "You want to avoid the database, backups and version coordination between CMS and Next.js.",
    "The customer's site is small and the need is text, images, news and prices.",
    "You want to keep the CMS outside the customer's codebase so it does not affect Next.js upgrades.",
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
    { q: "What if I want several languages later?", a: "Then Payload fits better. sitecms does not support multiple language versions of content." },
  ],
  sources: [
    { title: "Payload – GitHub", url: "https://github.com/payloadcms/payload" },
    { title: "Payload – Installation", url: "https://payloadcms.com/docs/getting-started/installation" },
    { title: "Payload – Live Preview", url: "https://payloadcms.com/docs/live-preview/overview" },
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
  modified: "2026-11-30",
  reviewed: "2026-11-30",
  answer:
    "Choose Strapi if you want to own and run your CMS yourself, model custom content types and have several languages. Choose sitecms if you would rather not run anything and just want a ready-made panel for a Next.js site. Strapi's cost is operations and your time, sitecms's cost is a monthly fee per site.",
  summary:
    "A CMS you install and run yourself. The Community edition is free under the MIT licence, and paid editions add things like live preview and content history.",
  pricingModel:
    "A free Community edition that you run yourself. The paid editions have a fixed monthly fee plus a fee per user, and Enterprise is quoted. Strapi Cloud is a separate hosting service.",
  bestFor: "Developers who want to deploy and own their CMS, with custom content types and several languages.",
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
    { aspect: "Preview", them: "Live Preview is not in Community. It is in the paid editions according to their pricing page.", us: US.preview },
    { aspect: "API", them: "REST and GraphQL.", us: "A REST API. No GraphQL." },
    { aspect: "Multiple languages", them: "Internationalisation is a free feature, off by default and enabled per content type.", us: US.i18n },
  ],
  chooseThem: [
    "You want to run and own the CMS yourself, for data reasons or to avoid a monthly fee.",
    "You need custom content types and relations between them.",
    "The site has to exist in several languages.",
    "You want to use GraphQL.",
    "The project is bigger than a small business site and the team can handle operations.",
  ],
  chooseUs: [
    "You do not want to run, update and back up a CMS for every customer.",
    "The site is a small Next.js site where the customer changes text, images, news and prices.",
    "You want live preview without upgrading to a paid edition.",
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
      a: "No. sitecms is offered as a service. The sitecms-next package is MIT-licensed, but the panel and the API are run by us.",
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
  modified: "2026-11-30",
  reviewed: "2026-11-30",
  answer:
    "Choose Contentful if you build for a larger organisation with several languages, many editors and needs for workflows and support. Choose sitecms if you have a small Next.js site and want a simple panel at a fixed price per site. Contentful is an enterprise platform, sitecms is a tool for small business sites.",
  summary: "A headless CMS as a service, with a free plan, a paid middle plan and Enterprise, and with usage-based limits on calls and bandwidth.",
  pricingModel:
    "Platform plans with caps on users, languages and usage, where the paid plans allow going over for a fee. Add-ons such as extra spaces and AI features are priced separately.",
  bestFor: "Larger organisations with several languages, several teams and needs for workflows and support.",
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
    "The site or the content has to exist in several languages.",
    "Many editors and several teams collaborate, with workflows and roles.",
    "The content is used in several places, not just on one site.",
    "The organisation requires support and service level agreements.",
  ],
  chooseUs: [
    "It is a small business site in Next.js.",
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
      a: "No. If the site needs several languages you should choose a system with built-in localisation, such as Contentful.",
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

export const EN_COMPARISONS: CompareEntry[] = [sanity, payload, strapi, contentful];

export function enCompareFor(slug: string): CompareEntry | undefined {
  return EN_COMPARISONS.find((c) => c.slug === slug);
}

export function latestEnComparisonDate(): string {
  return EN_COMPARISONS.map((c) => c.modified).sort().at(-1) ?? "2026-11-30";
}
