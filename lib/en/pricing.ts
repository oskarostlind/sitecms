import { HOBBY, PLANS, TRIAL_DAYS, TRIAL_MAX_SITES } from "../billing/plans";
import type { GuideFaq } from "../guides/types";
import { LIMITS } from "../site-facts";
import { EN_LANGUAGE_NOTE, sek } from "./facts";

const [solo, studio, byra] = PLANS;

export function enPricingAnswer(): string {
  return `sitecms costs ${solo.name} ${sek(solo.monthly)} per month for ${solo.maxSites} site, ${studio.name} ${sek(studio.monthly)} for ${studio.maxSites} sites and ${byra.name} ${sek(byra.monthly)} for ${byra.maxSites} sites. No VAT is added. Annual billing costs ten months. Every feature is in every plan. The first ${TRIAL_DAYS} days are free and need no card. After that, ${HOBBY.name} is free for one site where you are the only member.`;
}

export const EN_PRICING_FAQ: GuideFaq[] = [
  {
    q: "What does sitecms cost?",
    a: `${enPricingAnswer().split(". ").slice(0, 1).join("")}. That is the price per account, not per editor: the number of editors is unlimited.`,
  },
  {
    q: "Is there a free tier?",
    a: `Yes, ${HOBBY.name}. It covers one site where you are the only member, with every feature. New accounts start with the trial and then move to ${HOBBY.name} automatically. To invite a customer or a colleague, or to have more sites, you choose ${solo.name}, ${studio.name} or ${byra.name}.`,
  },
  {
    q: "Are drafts, scheduling, languages and custom roles included in every plan?",
    a: `Yes. Drafts and publishing, scheduled publishing, version history, up to ${LIMITS.locales} languages per site, custom content types, custom roles and the packages for Next.js, Astro, Nuxt, SvelteKit and plain JavaScript are in every plan, and the limits are the same in every plan. The plans differ only in the number of sites.`,
  },
  {
    q: "Is VAT added to the prices?",
    a: "No. The company behind sitecms is not VAT-registered, so the price shown is the full amount you pay, and the Stripe receipt shows no VAT.",
  },
  {
    q: "Which currency are the prices in?",
    a: "Swedish kronor (SEK). Payment is handled by Stripe, so your bank may add a currency conversion if your card is in another currency.",
  },
  {
    q: "How does the free trial work?",
    a: `You create an account and get ${TRIAL_DAYS} days with every feature and up to ${TRIAL_MAX_SITES} sites, without entering a card. We remind you before the period ends. You decide whether to continue and which plan to take.`,
  },
  {
    q: "What happens to the website if I stop paying?",
    a: `If you have one site and are its only member, the account moves to ${HOBBY.name}, which is free. Otherwise the panel is locked and nobody can change the content until the subscription is paid. The website keeps showing the content that was saved last. Quote requests and visitor statistics keep being received.`,
  },
  {
    q: "Who pays, the developer or the customer?",
    a: "Whoever owns the account pays. That is usually the developer or the agency, who can invoice the customer onwards, but the customer can also own the account and invite the developer. Editors are free, so the customer never pays per user.",
  },
  {
    q: "Is there a contract period?",
    a: "No. Monthly billing can be cancelled at any time and runs to the end of the period. Annual billing is paid one year at a time and costs ten months instead of twelve.",
  },
  {
    q: "What counts as a site?",
    a: "A customer site you have connected in the panel, with its own API key and its own content. It is counted per account, and it does not matter how many pages or editors the site has.",
  },
  {
    q: "More than 20 sites?",
    a: `Email us and we will find a solution. The ${byra.name} plan covers up to ${byra.maxSites} sites.`,
  },
  {
    q: "Is the panel available in English?",
    a: `Yes. ${EN_LANGUAGE_NOTE} The multiple-language feature is about the content of the customer's website, which can be translated into up to ${LIMITS.locales} languages. It does not change the language of the panel.`,
  },
];
