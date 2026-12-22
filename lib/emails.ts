import { escapeHtml } from "@/lib/mail";
import type { MembershipRole } from "@/lib/db/schema";
import { translator, tx, type T, type UiLang, type UiText } from "@/lib/ui-lang";

/**
 * Innehåll i transaktionsmejlen (bekräfta adress, återställ lösenord,
 * inbjudan, "du har redan ett konto"). Rena funktioner som returnerar
 * { subject, text, html } — själva utskicket görs med sendMail() i
 * lib/mail.ts, avsändaren kommer från env MAIL_FROM.
 *
 * HTML:en är medvetet enkel: inga tabeller, bara inline-styles, max 600px,
 * en knapp + länken utskriven i klartext som reserv för klienter som
 * blockerar knappar.
 *
 * Varje mejl tar `lang` = mottagarens språk (standard svenska, docs/PANELSPRAK.md).
 */

export type EmailContent = {
  subject: string;
  text: string;
  html: string;
};

export const MEMBERSHIP_ROLE_LABELS: Record<MembershipRole, UiText> = {
  owner: tx("Ägare", "Owner"),
  editor: tx("Redaktör", "Editor"),
};

const ROLE_DESCRIPTIONS: Record<MembershipRole, UiText> = {
  owner: tx(
    "ägare — du kan redigera innehåll och hantera inställningar, integration och medlemmar",
    "an owner — you can edit content and manage settings, integration and members",
  ),
  editor: tx(
    "redaktör — du kan redigera texter, bilder, inlägg och tjänster",
    "an editor — you can edit text, images, posts and services",
  ),
};

const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

type LayoutInput = {
  t: T;
  /** Dold förhandsvisningstext i inkorgen. */
  preheader: string;
  heading: string;
  /** Stycken (ren text — escapas här). */
  paragraphs: string[];
  button: { label: string; url: string };
  /** Liten text under knappen, t.ex. giltighetstid. */
  note?: string;
  /** Avslutande rad i grått, t.ex. "Om du inte bett om det här…". */
  footer: string;
};

function layout({ t, preheader, heading, paragraphs, button, note, footer }: LayoutInput): string {
  const url = escapeHtml(button.url);
  // Märket hämtas från samma värd som länken i mejlet (PNG — SVG stöds inte i Gmail/Outlook).
  let origin = "https://sitecms.se";
  try {
    origin = new URL(button.url).origin;
  } catch {
    // behåll standard
  }
  const markUrl = escapeHtml(`${origin}/logo-mark.png`);
  const body = paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#374151;">${escapeHtml(p)}</p>`,
    )
    .join("\n");

  return `<!doctype html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background:#eef1f6;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
<div style="max-width:600px;margin:0 auto;padding:40px 20px;font-family:${FONT};">
  <div style="background:#060a18;border-radius:14px 14px 0 0;padding:18px 28px;font-size:19px;font-weight:800;letter-spacing:-0.02em;color:#f3f6ff;">
    <img src="${markUrl}" width="26" height="26" alt="" style="display:inline-block;vertical-align:middle;margin-right:9px;border:0;"><span style="vertical-align:middle;">sitecms</span>
  </div>
  <div style="background:#ffffff;border:1px solid #e3e7ef;border-top:0;border-radius:0 0 14px 14px;padding:32px 28px;">
    <h1 style="margin:0 0 20px;font-size:22px;line-height:1.3;font-weight:600;color:#111827;">${escapeHtml(heading)}</h1>
    ${body}
    <div style="margin:28px 0 8px;">
      <a href="${url}" style="display:inline-block;background:#5df0a8;color:#032018;text-decoration:none;font-size:16px;font-weight:700;padding:13px 24px;border-radius:999px;">${escapeHtml(button.label)}</a>
    </div>
    ${note ? `<p style="margin:12px 0 0;font-size:14px;line-height:1.5;color:#6b7280;">${escapeHtml(note)}</p>` : ""}
    <p style="margin:24px 0 0;font-size:13px;line-height:1.5;color:#6b7280;">${t("Fungerar inte knappen? Kopiera länken till din webbläsare:", "Button not working? Copy the link into your browser:")}<br><a href="${url}" style="color:#0a7149;word-break:break-all;">${url}</a></p>
  </div>
  <p style="margin:20px 4px 0;font-size:13px;line-height:1.5;color:#9ca3af;">${escapeHtml(footer)}</p>
</div>
</body>
</html>`;
}

function greeting(name: string | null | undefined, t: T): string {
  const trimmed = name?.trim();
  return trimmed ? t(`Hej ${trimmed}!`, `Hi ${trimmed},`) : t("Hej!", "Hi,");
}

/** Bekräfta e-postadressen efter registrering. */
export function verifyEmail({ name, url, lang = "sv" }: { name?: string | null; url: string; lang?: UiLang }): EmailContent {
  const t = translator(lang);
  const subject = t("Bekräfta din e-postadress för sitecms", "Confirm your email address for sitecms");
  const intro = t(
    "Tack för att du skapade ett konto på sitecms. Klicka på knappen för att bekräfta din e-postadress, sedan kan du logga in.",
    "Thank you for creating a sitecms account. Click the button to confirm your email address, then you can log in.",
  );
  const note = t("Länken gäller i 7 dagar och kan bara användas en gång.", "The link is valid for 7 days and can only be used once.");
  const footer = t("Har du inte skapat något konto kan du ignorera det här mejlet — inget händer.", "If you did not create an account, you can ignore this email — nothing will happen.");

  return {
    subject,
    text: [greeting(name, t), "", intro, "", url, "", note, "", footer].join("\n"),
    html: layout({
      t,
      preheader: t("Ett klick kvar — bekräfta din e-postadress.", "One click left — confirm your email address."),
      heading: t("Bekräfta din e-postadress", "Confirm your email address"),
      paragraphs: [greeting(name, t), intro],
      button: { label: t("Bekräfta e-postadressen", "Confirm email address"), url },
      note,
      footer,
    }),
  };
}

/** Länk för att välja nytt lösenord (glömt lösenord, eller skickad av admin). */
export function resetEmail({ name, url, lang = "sv" }: { name?: string | null; url: string; lang?: UiLang }): EmailContent {
  const t = translator(lang);
  const subject = t("Välj ett nytt lösenord för sitecms", "Choose a new password for sitecms");
  const intro = t(
    "Vi har fått en begäran om att välja ett nytt lösenord för ditt konto på sitecms. Klicka på knappen för att välja ett nytt.",
    "We received a request to choose a new password for your sitecms account. Click the button to choose a new one.",
  );
  const note = t("Länken gäller i 2 timmar och kan bara användas en gång.", "The link is valid for 2 hours and can only be used once.");
  const footer = t(
    "Har du inte bett om ett nytt lösenord kan du ignorera det här mejlet — ditt nuvarande lösenord fortsätter att fungera.",
    "If you did not ask for a new password, you can ignore this email — your current password will keep working.",
  );

  return {
    subject,
    text: [greeting(name, t), "", intro, "", url, "", note, "", footer].join("\n"),
    html: layout({
      t,
      preheader: t("Välj ett nytt lösenord för ditt konto.", "Choose a new password for your account."),
      heading: t("Välj ett nytt lösenord", "Choose a new password"),
      paragraphs: [greeting(name, t), intro],
      button: { label: t("Välj nytt lösenord", "Choose new password"), url },
      note,
      footer,
    }),
  };
}

/** Inbjudan att bli medlem (ägare/redaktör) på en sajt. */
export function inviteEmail({
  siteName,
  inviterName,
  role,
  customRole,
  url,
  expiresDays = 7,
  lang = "sv",
}: {
  siteName: string;
  inviterName: string;
  role: MembershipRole;
  /** Fas 4: egen roll (namn + valfri beskrivning) i stället för redaktör. */
  customRole?: { name: string; description: string | null } | null;
  url: string;
  expiresDays?: number;
  lang?: UiLang;
}): EmailContent {
  const t = translator(lang);
  const subject = t(
    `${inviterName} har bjudit in dig till ${siteName} i sitecms`,
    `${inviterName} has invited you to ${siteName} in sitecms`,
  );
  const intro = t(
    `${inviterName} har bjudit in dig att hantera hemsidan ${siteName} i sitecms.`,
    `${inviterName} has invited you to manage the website ${siteName} in sitecms.`,
  );
  const custom = role === "editor" && customRole ? customRole : null;
  // Egna rollers namn och beskrivning är kundens innehåll och översätts inte.
  const customDetail = custom?.description ? ` — ${custom.description.replace(/[.\s]+$/, "")}` : "";
  const roleLine = custom
    ? t(`Du får rollen ${custom.name}${customDetail}.`, `Your role will be ${custom.name}${customDetail}.`)
    : t(`Du blir ${t(ROLE_DESCRIPTIONS[role])}.`, `You will be ${t(ROLE_DESCRIPTIONS[role])}.`);
  const roleName = custom ? custom.name : t(MEMBERSHIP_ROLE_LABELS[role]).toLowerCase();
  const how = t(
    "Klicka på knappen för att acceptera. Har du inget konto ännu väljer du namn och lösenord i nästa steg.",
    "Click the button to accept. If you do not have an account yet, you choose a name and password in the next step.",
  );
  const note = t(`Inbjudan gäller i ${expiresDays} dagar.`, `The invitation is valid for ${expiresDays} days.`);
  const footer = t(
    "Väntade du dig inte den här inbjudan kan du ignorera mejlet — inget konto aktiveras förrän du accepterar.",
    "If you were not expecting this invitation, you can ignore this email — no account is activated until you accept.",
  );

  return {
    subject,
    text: [t("Hej!", "Hi,"), "", intro, roleLine, "", how, "", url, "", note, "", footer].join("\n"),
    html: layout({
      t,
      preheader: t(`Du är inbjuden som ${roleName} till ${siteName}.`, `You are invited to ${siteName} as ${roleName}.`),
      heading: t(`Du är inbjuden till ${siteName}`, `You are invited to ${siteName}`),
      paragraphs: [t("Hej!", "Hi,"), intro, roleLine, how],
      button: { label: t("Acceptera inbjudan", "Accept invitation"), url },
      note,
      footer,
    }),
  };
}

/**
 * Skickas när någon försöker registrera en adress som redan har ett konto.
 * Sidan visar samma meddelande som vid en lyckad registrering, så att ingen
 * kan ta reda på vilka adresser som finns — ägaren av adressen får i stället
 * veta det här, med länkar för att logga in eller välja nytt lösenord.
 */
export function accountExistsEmail({
  name,
  loginUrl,
  forgotUrl,
  lang = "sv",
}: {
  name?: string | null;
  loginUrl: string;
  forgotUrl: string;
  lang?: UiLang;
}): EmailContent {
  const t = translator(lang);
  const subject = t("Du har redan ett konto på sitecms", "You already have a sitecms account");
  const intro = t(
    "Någon (förhoppningsvis du) försökte just skapa ett konto på sitecms med den här e-postadressen. Du har redan ett konto, så inget nytt skapades.",
    "Someone (hopefully you) has just tried to create a sitecms account with this email address. You already have an account, so no new one was created.",
  );
  const how = t(
    `Logga in som vanligt. Har du glömt lösenordet, eller har du aldrig valt något, kan du välja ett nytt här: ${forgotUrl}`,
    `Log in as usual. If you have forgotten your password, or never chose one, you can choose a new one here: ${forgotUrl}`,
  );
  const footer = t(
    "Var det inte du kan du ignorera det här mejlet — ditt konto är oförändrat.",
    "If it was not you, you can ignore this email — your account is unchanged.",
  );

  return {
    subject,
    text: [greeting(name, t), "", intro, "", t(`Logga in: ${loginUrl}`, `Log in: ${loginUrl}`), "", how, "", footer].join("\n"),
    html: layout({
      t,
      preheader: t("Du har redan ett konto — logga in eller välj ett nytt lösenord.", "You already have an account — log in or choose a new password."),
      heading: t("Du har redan ett konto", "You already have an account"),
      paragraphs: [
        greeting(name, t),
        intro,
        t(
          "Logga in som vanligt. Har du glömt lösenordet, eller har du aldrig valt något, kan du välja ett nytt via \"Glömt lösenord?\" på inloggningssidan.",
          "Log in as usual. If you have forgotten your password, or never chose one, you can choose a new one via \"Forgot password?\" on the login page.",
        ),
      ],
      button: { label: t("Logga in", "Log in"), url: loginUrl },
      footer,
    }),
  };
}

// ---------------------------------------------------------------------------
// Betalning (docs/BILLING.md "Mejl"). Kvitton skickar Stripe själv.
// ---------------------------------------------------------------------------

function longDate(date: Date, t: T): string {
  return date.toLocaleDateString(t("sv-SE", "en-GB"), { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Stockholm" });
}

/** 5 dagar före provperiodens slut (dagliga cronen). */
export function trialEndingEmail({
  name,
  endsAt,
  daysLeft,
  url,
  lang = "sv",
}: {
  name?: string | null;
  endsAt: Date;
  daysLeft: number;
  url: string;
  lang?: UiLang;
}): EmailContent {
  const t = translator(lang);
  const when = daysLeft <= 1 ? t("i morgon", "tomorrow") : t(`om ${daysLeft} dagar`, `in ${daysLeft} days`);
  const subject = t(`Din provperiod på sitecms tar slut ${when}`, `Your sitecms trial ends ${when}`);
  const intro = t(
    `Din kostnadsfria provperiod på sitecms tar slut ${when} (${longDate(endsAt, t)}).`,
    `Your free sitecms trial ends ${when} (${longDate(endsAt, t)}).`,
  );
  const what = t(
    "Välj en plan för att fortsätta redigera dina sajter. Planerna skiljer sig bara i antal sajter — allt ingår i alla.",
    "Choose a plan to keep editing your sites. The plans differ only in the number of sites — everything is included in all of them.",
  );
  const safe = t(
    "Har du bara en sajt och är ensam på den fortsätter du gratis på Hobby utan att göra något. Annars låses panelen om du inte väljer en plan, men dina hemsidor fortsätter att fungera och visa det senast sparade innehållet.",
    "If you have only one site and are its only member, you continue for free on Hobby without doing anything. Otherwise the panel is locked unless you choose a plan, but your websites keep working and show the content that was saved last.",
  );
  const footer = t("Frågor? Svara på det här mejlet så hör vi av oss.", "Questions? Reply to this email and we will get back to you.");

  return {
    subject,
    text: [greeting(name, t), "", intro, what, "", safe, "", url, "", footer].join("\n"),
    html: layout({
      t,
      preheader: t(
        `Provperioden tar slut ${when} — välj en plan för att fortsätta redigera.`,
        `Your trial ends ${when} — choose a plan to keep editing.`,
      ),
      heading: t(`Provperioden tar slut ${when}`, `Your trial ends ${when}`),
      paragraphs: [greeting(name, t), intro, what, safe],
      button: { label: t("Välj plan", "Choose a plan"), url },
      footer,
    }),
  };
}

/** Dagen provperioden tar slut (dagliga cronen). */
export function trialEndedEmail({
  name,
  url,
  hobby = false,
  lang = "sv",
}: {
  name?: string | null;
  url: string;
  hobby?: boolean;
  lang?: UiLang;
}): EmailContent {
  const t = translator(lang);
  if (hobby) {
    const subject = t("Du fortsätter gratis på sitecms Hobby", "You continue for free on sitecms Hobby");
    const intro = t(
      "Din provperiod på sitecms är slut. Eftersom du har högst en sajt och är ensam på den fortsätter du gratis på Hobby, med alla funktioner.",
      "Your sitecms trial has ended. As you have at most one site and are its only member, you continue for free on Hobby, with every feature.",
    );
    const what = t("Vill du bjuda in en kund eller kollega, eller ha fler sajter, väljer du en plan.", "To invite a customer or a colleague, or to have more sites, choose a plan.");
    const footer = t("Frågor? Svara på det här mejlet så hör vi av oss.", "Questions? Reply to this email and we will get back to you.");
    return {
      subject,
      text: [greeting(name, t), "", intro, "", what, "", url, "", footer].join("\n"),
      html: layout({
        t,
        preheader: t("Du behöver inte göra något. Panelen fungerar som förut.", "You do not need to do anything. The panel works as before."),
        heading: t("Du fortsätter gratis på Hobby", "You continue for free on Hobby"),
        paragraphs: [greeting(name, t), intro, what],
        button: { label: t("Se planerna", "See the plans"), url },
        footer,
      }),
    };
  }
  const subject = t("Din provperiod på sitecms är slut", "Your sitecms trial has ended");
  const intro = t(
    "Din kostnadsfria provperiod på sitecms är slut, och panelen är låst tills du väljer en plan.",
    "Your free sitecms trial has ended, and the panel is locked until you choose a plan.",
  );
  const safe = t(
    "Dina hemsidor fungerar som vanligt och visar det senast sparade innehållet. Inga besökarförfrågningar går förlorade.",
    "Your websites work as usual and show the content that was saved last. No requests from visitors are lost.",
  );
  const what = t("Välj en plan så kan du och dina redaktörer redigera igen direkt.", "Choose a plan and you and your editors can edit again straight away.");
  const footer = t("Frågor? Svara på det här mejlet så hör vi av oss.", "Questions? Reply to this email and we will get back to you.");

  return {
    subject,
    text: [greeting(name, t), "", intro, safe, "", what, "", url, "", footer].join("\n"),
    html: layout({
      t,
      preheader: t("Välj en plan för att låsa upp panelen — hemsidorna fungerar som vanligt.", "Choose a plan to unlock the panel — your websites work as usual."),
      heading: t("Provperioden är slut", "Your trial has ended"),
      paragraphs: [greeting(name, t), intro, safe, what],
      button: { label: t("Välj plan", "Choose a plan"), url },
      footer,
    }),
  };
}

/** Från webhooken (invoice.payment_failed), högst en gång per misslyckad period. */
export function paymentFailedEmail({ name, url, lang = "sv" }: { name?: string | null; url: string; lang?: UiLang }): EmailContent {
  const t = translator(lang);
  const subject = t("Betalningen för sitecms gick inte igenom", "Your payment for sitecms did not go through");
  const intro = t("Vi kunde inte dra betalningen för ditt sitecms-abonnemang.", "We could not take the payment for your sitecms subscription.");
  const what = t(
    "Uppdatera ditt kort under Abonnemang → Hantera abonnemang. Vi försöker dra betalningen igen automatiskt de närmaste veckorna, och allt fungerar som vanligt under tiden.",
    "Update your card under Subscription → Manage subscription. We will automatically retry the payment over the next few weeks, and everything works as usual in the meantime.",
  );
  const footer = t("Har du redan uppdaterat kortet kan du ignorera det här mejlet.", "If you have already updated your card, you can ignore this email.");

  return {
    subject,
    text: [greeting(name, t), "", intro, what, "", url, "", footer].join("\n"),
    html: layout({
      t,
      preheader: t("Uppdatera ditt kort så fortsätter allt som vanligt.", "Update your card and everything carries on as usual."),
      heading: t("Betalningen gick inte igenom", "The payment did not go through"),
      paragraphs: [greeting(name, t), intro, what],
      button: { label: t("Uppdatera kortet", "Update card"), url },
      footer,
    }),
  };
}

// ---------------------------------------------------------------------------
// Egna roller (fas 4): "Begär publicering"
// ---------------------------------------------------------------------------

/**
 * Till ägare/redaktörer som kan publicera, när en medlem utan
 * publiceringsrätt ber om publicering av ett utkast. Högst ett mejl per enhet
 * och timme (lib/permissions/publish-request.ts).
 */
export function publishRequestEmail({
  name,
  requesterName,
  siteName,
  entityLabel,
  url,
  lang = "sv",
}: {
  name?: string | null;
  requesterName: string;
  siteName: string;
  /** T.ex. "sidan Startsida" eller "inlägget Vårens nyheter". */
  entityLabel: string;
  url: string;
  lang?: UiLang;
}): EmailContent {
  const t = translator(lang);
  const subject = t(
    `${requesterName} vill publicera ${entityLabel} på ${siteName}`,
    `${requesterName} wants to publish ${entityLabel} on ${siteName}`,
  );
  const intro = t(
    `${requesterName} har gjort ändringar i ${entityLabel} på ${siteName} och ber dig publicera dem.`,
    `${requesterName} has made changes to ${entityLabel} on ${siteName} and is asking you to publish them.`,
  );
  const how = t(
    "Granska utkastet och klicka på Publicera om det ser bra ut. Ändringarna syns inte på hemsidan förrän någon publicerar.",
    "Review the draft and click Publish if it looks good. The changes do not appear on the website until someone publishes them.",
  );
  const footer = t(
    "Du får det här mejlet eftersom du kan publicera på sajten. Vi skickar högst ett mejl i timmen för samma sak.",
    "You are receiving this email because you can publish on the site. We send at most one email per hour about the same item.",
  );

  return {
    subject,
    text: [greeting(name, t), "", intro, how, "", url, "", footer].join("\n"),
    html: layout({
      t,
      preheader: t(`${requesterName} ber om publicering av ${entityLabel}.`, `${requesterName} is asking for ${entityLabel} to be published.`),
      heading: t("Ändringar väntar på publicering", "Changes are waiting to be published"),
      paragraphs: [greeting(name, t), intro, how],
      button: { label: t("Granska och publicera", "Review and publish"), url },
      footer,
    }),
  };
}
