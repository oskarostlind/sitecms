import { PLANS, TRIAL_DAYS, TRIAL_MAX_SITES } from "../billing/plans";
import { AUTHOR, INIT_CMD, NEXT_MIN_VERSION, NPM_PACKAGE } from "../site-facts";

/**
 * Engelska fakta om sitecms. Samma sanning som lib/site-facts.ts, på engelska.
 * Belopp kommer alltid ur lib/billing/plans.ts, aldrig hårdkodade.
 */

export const EN_ENTITY_DESCRIPTION =
  "sitecms is a Swedish headless CMS where business owners edit the text, images, news, services and prices on their website themselves, and where the developer connects a Next.js site with the npm package sitecms-next.";

/** "SEK 1,490". */
export function sek(amount: number): string {
  return `SEK ${amount.toLocaleString("en-US")}`;
}

const sites = (n: number) => `${n} ${n === 1 ? "site" : "sites"}`;

export function enPlanLine(plan: (typeof PLANS)[number]): string {
  return `${plan.name} (${sites(plan.maxSites)}) ${sek(plan.monthly)} per month`;
}

export function enPlanSummary(): string {
  return PLANS.map(enPlanLine).join(", ");
}

export const EN_PRICE_NOTE =
  "The price is the full amount: no VAT is added, because the company behind sitecms is not VAT-registered. Annual billing costs ten months instead of twelve.";

export const EN_TRIAL = `${TRIAL_DAYS} days free, no card`;

export const EN_AFTER_TRIAL =
  "If you do not pay when the trial ends, the panel is locked so nobody can edit. The website keeps showing the content that was saved last.";

export const EN_INCLUDED: readonly string[] = [
  "Text, images, posts, services and prices",
  "Live preview",
  "Quote requests with attachments",
  "SEO score and cookie-free visitor statistics",
  "Unlimited editors",
  "The npm package sitecms-next and an open API",
];

/** The honest part, stated up front on every English page that needs it. */
export const EN_LANGUAGE_NOTE =
  "The editing panel, the emails sitecms sends and support are in Swedish today. There is no English interface. Prices are in Swedish kronor (SEK). sitecms is built for small Swedish business websites, so check that this fits before you start a trial.";

export function enKeyFacts(): [label: string, value: string][] {
  return [
    ["What it is", EN_ENTITY_DESCRIPTION],
    ["Who it is for", "Small businesses that want to change their website themselves, and the developers and agencies who build sites for them."],
    [
      "Pricing",
      `${enPlanSummary()}. ${EN_PRICE_NOTE} Trial: ${TRIAL_DAYS} days free without a card, with up to ${TRIAL_MAX_SITES} sites.`,
    ],
    ["After the trial", EN_AFTER_TRIAL],
    ["Included in every plan", `${EN_INCLUDED.join("; ")}.`],
    [
      "Technology",
      `Works with Next.js ${NEXT_MIN_VERSION} or later (App Router) through the npm package ${NPM_PACKAGE}, installed with \`${INIT_CMD}\` and one environment variable (CMS_API_KEY). Other frameworks can read the content over the REST API. The package is MIT-licensed.`,
    ],
    [
      "How the customer edits",
      "Structured fields per page (text, rich text and images with alt text), posts, services with prices, SEO title and description per page and a media library. A change shows on the site within seconds.",
    ],
    [
      "What it does not do",
      "It is not a website builder and has no drag-and-drop page builder. It is not an e-commerce system. There are no multiple language versions of the same content. It does not work for WordPress, Wix or Squarespace. It is offered as a hosted service and cannot be run on your own server.",
    ],
    ["Language", EN_LANGUAGE_NOTE],
    ["Built by", `${AUTHOR.name}, ${AUTHOR.place}, Sweden.`],
    ["Contact", AUTHOR.email],
  ];
}
