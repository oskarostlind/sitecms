import { escapeHtml } from "@/lib/mail";
import type { MembershipRole } from "@/lib/db/schema";

/**
 * Innehåll i transaktionsmejlen (bekräfta adress, återställ lösenord,
 * inbjudan, "du har redan ett konto"). Rena funktioner som returnerar
 * { subject, text, html } — själva utskicket görs med sendMail() i
 * lib/mail.ts, avsändaren kommer från env MAIL_FROM.
 *
 * HTML:en är medvetet enkel: inga tabeller, bara inline-styles, max 600px,
 * en knapp + länken utskriven i klartext som reserv för klienter som
 * blockerar knappar.
 */

export type EmailContent = {
  subject: string;
  text: string;
  html: string;
};

export const MEMBERSHIP_ROLE_LABELS: Record<MembershipRole, string> = {
  owner: "Ägare",
  editor: "Redaktör",
};

const ROLE_DESCRIPTIONS: Record<MembershipRole, string> = {
  owner: "ägare — du kan redigera innehåll och hantera inställningar, integration och medlemmar",
  editor: "redaktör — du kan redigera texter, bilder, inlägg och tjänster",
};

const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

type LayoutInput = {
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

function layout({ preheader, heading, paragraphs, button, note, footer }: LayoutInput): string {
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
<html lang="sv">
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
    <p style="margin:24px 0 0;font-size:13px;line-height:1.5;color:#6b7280;">Fungerar inte knappen? Kopiera länken till din webbläsare:<br><a href="${url}" style="color:#0a7149;word-break:break-all;">${url}</a></p>
  </div>
  <p style="margin:20px 4px 0;font-size:13px;line-height:1.5;color:#9ca3af;">${escapeHtml(footer)}</p>
</div>
</body>
</html>`;
}

function greeting(name: string | null | undefined): string {
  const trimmed = name?.trim();
  return trimmed ? `Hej ${trimmed}!` : "Hej!";
}

/** Bekräfta e-postadressen efter registrering. */
export function verifyEmail({ name, url }: { name?: string | null; url: string }): EmailContent {
  const subject = "Bekräfta din e-postadress för sitecms";
  const intro = "Tack för att du skapade ett konto på sitecms. Klicka på knappen för att bekräfta din e-postadress, sedan kan du logga in.";
  const note = "Länken gäller i 7 dagar och kan bara användas en gång.";
  const footer = "Har du inte skapat något konto kan du ignorera det här mejlet — inget händer.";

  return {
    subject,
    text: [greeting(name), "", intro, "", url, "", note, "", footer].join("\n"),
    html: layout({
      preheader: "Ett klick kvar — bekräfta din e-postadress.",
      heading: "Bekräfta din e-postadress",
      paragraphs: [greeting(name), intro],
      button: { label: "Bekräfta e-postadressen", url },
      note,
      footer,
    }),
  };
}

/** Länk för att välja nytt lösenord (glömt lösenord, eller skickad av admin). */
export function resetEmail({ name, url }: { name?: string | null; url: string }): EmailContent {
  const subject = "Välj ett nytt lösenord för sitecms";
  const intro = "Vi har fått en begäran om att välja ett nytt lösenord för ditt konto på sitecms. Klicka på knappen för att välja ett nytt.";
  const note = "Länken gäller i 2 timmar och kan bara användas en gång.";
  const footer = "Har du inte bett om ett nytt lösenord kan du ignorera det här mejlet — ditt nuvarande lösenord fortsätter att fungera.";

  return {
    subject,
    text: [greeting(name), "", intro, "", url, "", note, "", footer].join("\n"),
    html: layout({
      preheader: "Välj ett nytt lösenord för ditt konto.",
      heading: "Välj ett nytt lösenord",
      paragraphs: [greeting(name), intro],
      button: { label: "Välj nytt lösenord", url },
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
}: {
  siteName: string;
  inviterName: string;
  role: MembershipRole;
  /** Fas 4: egen roll (namn + valfri beskrivning) i stället för redaktör. */
  customRole?: { name: string; description: string | null } | null;
  url: string;
  expiresDays?: number;
}): EmailContent {
  const subject = `${inviterName} har bjudit in dig till ${siteName} i sitecms`;
  const intro = `${inviterName} har bjudit in dig att hantera hemsidan ${siteName} i sitecms.`;
  const custom = role === "editor" && customRole ? customRole : null;
  const roleLine = custom
    ? `Du får rollen ${custom.name}${custom.description ? ` — ${custom.description.replace(/[.\s]+$/, "")}` : ""}.`
    : `Du blir ${ROLE_DESCRIPTIONS[role]}.`;
  const roleName = custom ? custom.name : MEMBERSHIP_ROLE_LABELS[role].toLowerCase();
  const how = "Klicka på knappen för att acceptera. Har du inget konto ännu väljer du namn och lösenord i nästa steg.";
  const note = `Inbjudan gäller i ${expiresDays} dagar.`;
  const footer = "Väntade du dig inte den här inbjudan kan du ignorera mejlet — inget konto aktiveras förrän du accepterar.";

  return {
    subject,
    text: ["Hej!", "", intro, roleLine, "", how, "", url, "", note, "", footer].join("\n"),
    html: layout({
      preheader: `Du är inbjuden som ${roleName} till ${siteName}.`,
      heading: `Du är inbjuden till ${siteName}`,
      paragraphs: ["Hej!", intro, roleLine, how],
      button: { label: "Acceptera inbjudan", url },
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
}: {
  name?: string | null;
  loginUrl: string;
  forgotUrl: string;
}): EmailContent {
  const subject = "Du har redan ett konto på sitecms";
  const intro = "Någon (förhoppningsvis du) försökte just skapa ett konto på sitecms med den här e-postadressen. Du har redan ett konto, så inget nytt skapades.";
  const how = `Logga in som vanligt. Har du glömt lösenordet, eller har du aldrig valt något, kan du välja ett nytt här: ${forgotUrl}`;
  const footer = "Var det inte du kan du ignorera det här mejlet — ditt konto är oförändrat.";

  return {
    subject,
    text: [greeting(name), "", intro, "", `Logga in: ${loginUrl}`, "", how, "", footer].join("\n"),
    html: layout({
      preheader: "Du har redan ett konto — logga in eller välj ett nytt lösenord.",
      heading: "Du har redan ett konto",
      paragraphs: [greeting(name), intro, "Logga in som vanligt. Har du glömt lösenordet, eller har du aldrig valt något, kan du välja ett nytt via \"Glömt lösenord?\" på inloggningssidan."],
      button: { label: "Logga in", url: loginUrl },
      footer,
    }),
  };
}

// ---------------------------------------------------------------------------
// Betalning (docs/BILLING.md "Mejl"). Kvitton skickar Stripe själv.
// ---------------------------------------------------------------------------

function swedishDate(date: Date): string {
  return date.toLocaleDateString("sv-SE", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Stockholm" });
}

/** 5 dagar före provperiodens slut (dagliga cronen). */
export function trialEndingEmail({
  name,
  endsAt,
  daysLeft,
  url,
}: {
  name?: string | null;
  endsAt: Date;
  daysLeft: number;
  url: string;
}): EmailContent {
  const when = daysLeft <= 1 ? "i morgon" : `om ${daysLeft} dagar`;
  const subject = `Din provperiod på sitecms tar slut ${when}`;
  const intro = `Din kostnadsfria provperiod på sitecms tar slut ${when} (${swedishDate(endsAt)}).`;
  const what = "Välj en plan för att fortsätta redigera dina sajter. Planerna skiljer sig bara i antal sajter — allt ingår i alla.";
  const safe = "Har du bara en sajt och är ensam på den fortsätter du gratis på Hobby utan att göra något. Annars låses panelen om du inte väljer en plan, men dina hemsidor fortsätter att fungera och visa det senast sparade innehållet.";
  const footer = "Frågor? Svara på det här mejlet så hör vi av oss.";

  return {
    subject,
    text: [greeting(name), "", intro, what, "", safe, "", url, "", footer].join("\n"),
    html: layout({
      preheader: `Provperioden tar slut ${when} — välj en plan för att fortsätta redigera.`,
      heading: `Provperioden tar slut ${when}`,
      paragraphs: [greeting(name), intro, what, safe],
      button: { label: "Välj plan", url },
      footer,
    }),
  };
}

/** Dagen provperioden tar slut (dagliga cronen). */
export function trialEndedEmail({ name, url, hobby = false }: { name?: string | null; url: string; hobby?: boolean }): EmailContent {
  if (hobby) {
    const subject = "Du fortsätter gratis på sitecms Hobby";
    const intro = "Din provperiod på sitecms är slut. Eftersom du har högst en sajt och är ensam på den fortsätter du gratis på Hobby, med alla funktioner.";
    const what = "Vill du bjuda in en kund eller kollega, eller ha fler sajter, väljer du en plan.";
    const footer = "Frågor? Svara på det här mejlet så hör vi av oss.";
    return {
      subject,
      text: [greeting(name), "", intro, "", what, "", url, "", footer].join("\n"),
      html: layout({
        preheader: "Du behöver inte göra något. Panelen fungerar som förut.",
        heading: "Du fortsätter gratis på Hobby",
        paragraphs: [greeting(name), intro, what],
        button: { label: "Se planerna", url },
        footer,
      }),
    };
  }
  const subject = "Din provperiod på sitecms är slut";
  const intro = "Din kostnadsfria provperiod på sitecms är slut, och panelen är låst tills du väljer en plan.";
  const safe = "Dina hemsidor fungerar som vanligt och visar det senast sparade innehållet. Inga besökarförfrågningar går förlorade.";
  const what = "Välj en plan så kan du och dina redaktörer redigera igen direkt.";
  const footer = "Frågor? Svara på det här mejlet så hör vi av oss.";

  return {
    subject,
    text: [greeting(name), "", intro, safe, "", what, "", url, "", footer].join("\n"),
    html: layout({
      preheader: "Välj en plan för att låsa upp panelen — hemsidorna fungerar som vanligt.",
      heading: "Provperioden är slut",
      paragraphs: [greeting(name), intro, safe, what],
      button: { label: "Välj plan", url },
      footer,
    }),
  };
}

/** Från webhooken (invoice.payment_failed), högst en gång per misslyckad period. */
export function paymentFailedEmail({ name, url }: { name?: string | null; url: string }): EmailContent {
  const subject = "Betalningen för sitecms gick inte igenom";
  const intro = "Vi kunde inte dra betalningen för ditt sitecms-abonnemang.";
  const what = "Uppdatera ditt kort under Abonnemang → Hantera abonnemang. Vi försöker dra betalningen igen automatiskt de närmaste veckorna, och allt fungerar som vanligt under tiden.";
  const footer = "Har du redan uppdaterat kortet kan du ignorera det här mejlet.";

  return {
    subject,
    text: [greeting(name), "", intro, what, "", url, "", footer].join("\n"),
    html: layout({
      preheader: "Uppdatera ditt kort så fortsätter allt som vanligt.",
      heading: "Betalningen gick inte igenom",
      paragraphs: [greeting(name), intro, what],
      button: { label: "Uppdatera kortet", url },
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
}: {
  name?: string | null;
  requesterName: string;
  siteName: string;
  /** T.ex. "sidan Startsida" eller "inlägget Vårens nyheter". */
  entityLabel: string;
  url: string;
}): EmailContent {
  const subject = `${requesterName} vill publicera ${entityLabel} på ${siteName}`;
  const intro = `${requesterName} har gjort ändringar i ${entityLabel} på ${siteName} och ber dig publicera dem.`;
  const how = "Granska utkastet och klicka på Publicera om det ser bra ut. Ändringarna syns inte på hemsidan förrän någon publicerar.";
  const footer = "Du får det här mejlet eftersom du kan publicera på sajten. Vi skickar högst ett mejl i timmen för samma sak.";

  return {
    subject,
    text: [greeting(name), "", intro, how, "", url, "", footer].join("\n"),
    html: layout({
      preheader: `${requesterName} ber om publicering av ${entityLabel}.`,
      heading: "Ändringar väntar på publicering",
      paragraphs: [greeting(name), intro, how],
      button: { label: "Granska och publicera", url },
      footer,
    }),
  };
}
