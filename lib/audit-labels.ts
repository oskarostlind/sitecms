/**
 * Läsbara beskrivningar (svenska eller engelska) av rader i aktivitetsloggen (`audit_logs`).
 *
 * `detail` skrivs av server actions via `logActivity()` och är redan en
 * mänsklig mening ("Uppdaterade Hero-sektion på Startsidan"). Saknas den
 * faller vi tillbaka på en etikett för `action`-nyckeln, och i sista hand på
 * själva nyckeln – så en rad blir aldrig tom.
 *
 * Ren funktion utan tunga beroenden: kan användas i både server- och klientkod.
 */

import { translator, tx, type T, type UiText } from "./ui-lang";

const SV = translator("sv");

const ACTION_LABELS: Record<string, UiText> = {
  "account.password_change": tx("Bytte lösenord", "Changed password"),
  "activity.undo": tx("Ångrade en ändring", "Undid a change"),
  "apikeys.create": tx("Skapade en API-nyckel", "Created an API key"),
  "apikeys.delete": tx("Tog bort en API-nyckel", "Deleted an API key"),
  "blocks.update": tx("Uppdaterade innehåll på en sida", "Updated content on a page"),
  "media.upload": tx("Laddade upp en fil", "Uploaded a file"),
  "media.delete": tx("Tog bort en fil", "Deleted a file"),
  "posts.create": tx("Skapade ett inlägg", "Created a post"),
  "posts.update": tx("Uppdaterade ett inlägg", "Updated a post"),
  "posts.publish": tx("Publicerade ett inlägg", "Published a post"),
  "posts.delete": tx("Tog bort ett inlägg", "Deleted a post"),
  "seo.create": tx("Lade till SEO-inställningar", "Added SEO settings"),
  "seo.update": tx("Uppdaterade SEO-inställningar", "Updated SEO settings"),
  "seo.delete": tx("Tog bort SEO-inställningar", "Deleted SEO settings"),
  "seo.score.run": tx("Räknade om SEO-poängen", "Recalculated the SEO score"),
  "services.create": tx("Lade till en tjänst", "Added a service"),
  "services.update": tx("Uppdaterade en tjänst", "Updated a service"),
  "services.delete": tx("Tog bort en tjänst", "Deleted a service"),
  "sites.create": tx("Skapade sajten", "Created the site"),
  "quotes.status": tx("Ändrade status på en offertförfrågan", "Changed the status of a quote request"),
  "quotes.delete": tx("Tog bort en offertförfrågan", "Deleted a quote request"),
  "sites.update": tx("Uppdaterade sajtens inställningar", "Updated the site settings"),
  "sites.secret_regenerate": tx("Skapade en ny hemlig nyckel", "Created a new secret key"),
  "site.locale_added": tx("Lade till ett språk", "Added a language"),
  "site.locale_removed": tx("Tog bort ett språk", "Removed a language"),
  "site.locale_default_changed": tx("Bytte standardspråk", "Changed the default language"),
  "translations.save": tx("Sparade en översättning", "Saved a translation"),
  "users.create": tx("Skapade en användare", "Created a user"),
  "users.delete": tx("Tog bort en användare", "Deleted a user"),
  "users.password_reset": tx("Återställde ett lösenord", "Reset a password"),
  "account.signup": tx("Skapade sitt konto", "Created their account"),
  "account.verify": tx("Bekräftade sin e-postadress", "Confirmed their email address"),
  "account.password_reset": tx("Återställde sitt lösenord via e-post", "Reset their password by email"),
  "members.invite": tx("Bjöd in en medlem", "Invited a member"),
  "members.invite_resend": tx("Skickade om en inbjudan", "Resent an invitation"),
  "members.invite_revoke": tx("Återkallade en inbjudan", "Revoked an invitation"),
  "members.accept": tx("Accepterade en inbjudan", "Accepted an invitation"),
  "members.role_change": tx("Ändrade en medlems roll", "Changed a member's role"),
  "members.remove": tx("Tog bort en medlem", "Removed a member"),
  "pages.create": tx("Skapade en sida", "Created a page"),
  "pages.update": tx("Uppdaterade en sida", "Updated a page"),
  "pages.delete": tx("Tog bort en sida", "Deleted a page"),
  "blocks.create": tx("Lade till ett fält", "Added a field"),
  "blocks.delete": tx("Tog bort ett fält", "Deleted a field"),
  "schema.sync": tx("Synkade sajtens struktur från kundsajten", "Synced the site structure from the customer site"),
  "sites.connection_check": tx("Testade anslutningen till kundsajten", "Tested the connection to the customer site"),
  "sites.delete": tx("Tog bort sajten", "Deleted the site"),
  "account.delete": tx("Avslutade sitt konto", "Closed their account"),
  "billing.checkout_started": tx("Gick till kassan för ett abonnemang", "Went to checkout for a subscription"),
  "billing.subscribed": tx("Startade ett abonnemang", "Started a subscription"),
  "billing.plan_changed": tx("Bytte abonnemang", "Changed subscription"),
  "billing.canceled": tx("Sade upp abonnemanget", "Cancelled the subscription"),
  "billing.payment_failed": tx("Betalningen för abonnemanget misslyckades", "The subscription payment failed"),
  "billing.duplicate_canceled": tx("Avslutade ett dubblettabonnemang", "Cancelled a duplicate subscription"),
  "billing.exempt_granted": tx("Gav ett konto gratis åtkomst", "Gave an account free access"),
  "billing.exempt_revoked": tx("Tog bort gratis åtkomst för ett konto", "Removed free access for an account"),
  "billing.trial_changed": tx("Ändrade provperioden för ett konto", "Changed the trial period for an account"),
  "content.draft_saved": tx("Sparade ett utkast", "Saved a draft"),
  "content.published": tx("Publicerade ett utkast", "Published a draft"),
  "content.scheduled": tx("Schemalade en publicering", "Scheduled a publication"),
  "content.schedule_canceled": tx("Avbröt en schemalagd publicering", "Cancelled a scheduled publication"),
  "content.draft_discarded": tx("Förkastade ett utkast", "Discarded a draft"),
  "content.restored": tx("Återställde en tidigare version", "Restored an earlier version"),
  "sites.draft_mode": tx("Ändrade utkastläge", "Changed draft mode"),
  // Fas 2: samlingar (lib/collections/store.ts, lib/schema-sync.ts)
  "entries.create": tx("Skapade en post i en samling", "Created an entry in a collection"),
  "entries.update": tx("Uppdaterade en post i en samling", "Updated an entry in a collection"),
  "entries.publish": tx("Publicerade en post i en samling", "Published an entry in a collection"),
  "entries.unpublish": tx("Avpublicerade en post i en samling", "Unpublished an entry in a collection"),
  "entries.delete": tx("Tog bort en post ur en samling", "Removed an entry from a collection"),
  "entries.reorder": tx("Ändrade ordningen i en samling", "Changed the order in a collection"),
  "collections.sync": tx("Synkade samlingar från kundsajten", "Synced collections from the customer site"),
  "roles.create": tx("Skapade en roll", "Created a role"),
  "roles.update": tx("Ändrade en roll", "Changed a role"),
  "roles.delete": tx("Tog bort en roll", "Deleted a role"),
  "content.publish_requested": tx("Bad om publicering", "Requested publishing"),
};

/** Etikett för en action-nyckel, t.ex. "posts.create" → "Skapade ett inlägg". */
export function actionLabel(action: string, t: T = SV): string {
  const label = ACTION_LABELS[action];
  return label ? t(label) : action;
}

/** Text som visas för en rad i aktivitetsloggen: `detail` om den finns, annars etikett för `action`. */
export function describeActivity(row: { action: string; detail?: string | null }, t: T = SV): string {
  const detail = row.detail?.trim();
  return detail ? detail : actionLabel(row.action, t);
}
