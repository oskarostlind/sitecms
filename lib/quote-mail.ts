import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { escapeHtml, sendMail, type MailResult } from "@/lib/mail";
import { translator, tx, type T } from "@/lib/ui-lang";
import type { QuoteInput } from "@/lib/quote-validation";

type Row = [label: string, value: string | null];

const CUSTOMER_TYPE_LABEL = { privat: tx("Privat", "Private"), foretag: tx("Företag", "Business") } as const;

/** Mottagarens språk om adressen hör till ett konto, annars svenska. Ett databasfel får aldrig stoppa mejlet. */
async function recipientT(email: string): Promise<T> {
  try {
    const [row] = await db
      .select({ uiLang: users.uiLang })
      .from(users)
      .where(sql`lower(${users.email}) = ${email.toLowerCase()}`)
      .limit(1);
    return translator(row?.uiLang === "en" ? "en" : "sv");
  } catch (err) {
    console.error("quote-mail: kunde inte läsa mottagarens språk", err instanceof Error ? err.message : err);
    return translator("sv");
  }
}

function rows(q: QuoteInput, t: T): Row[] {
  return [
    [t("Namn", "Name"), q.name],
    [t("Företag", "Company"), q.company],
    [t("Kundtyp", "Customer type"), q.customerType ? t(CUSTOMER_TYPE_LABEL[q.customerType]) : null],
    [t("Telefon", "Phone"), q.phone],
    [t("E-post", "Email"), q.email],
    [t("Typ av uppdrag", "Type of job"), q.jobType],
    [t("Maskin", "Machine"), q.machine],
    [t("Plats/ort", "Location/town"), q.location],
    [t("Postnummer", "Postcode"), q.postalCode],
    [t("Önskad start", "Preferred start"), q.desiredStart],
    ["Budget", q.budget],
    [t("ROT-avdrag", "ROT deduction"), q.rot === true ? t("Ja", "Yes") : q.rot === false ? t("Nej", "No") : null],
  ];
}

const FONT = "font-family:Arial,sans-serif;font-size:14px";

function formatSize(bytes: number, t: T): string {
  if (!bytes) return "";
  return bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} kB` : `${(bytes / (1024 * 1024)).toFixed(1).replace(".", t.lang === "en" ? "." : ",")} MB`;
}

function table(q: QuoteInput, t: T, { includeAttachments = false, includeSource = false } = {}): { text: string; html: string } {
  const filled = rows(q, t).filter(([, v]) => v);
  const extra = Object.entries(q.extra ?? {});
  const attachments = includeAttachments ? (q.attachments ?? []) : [];

  let text = filled.map(([k, v]) => `${k}: ${v}`).join("\n") + `\n\n${t("Beskrivning", "Description")}:\n${q.description}`;
  let html =
    `<table cellpadding="6" style="border-collapse:collapse;${FONT}">` +
    filled
      .map(
        ([k, v]) =>
          `<tr><td style="color:#5B636B;vertical-align:top">${escapeHtml(k)}</td><td><strong>${escapeHtml(v!)}</strong></td></tr>`,
      )
      .join("") +
    `</table><p style="${FONT}"><strong>${t("Beskrivning", "Description")}</strong><br>${escapeHtml(q.description).replace(/\n/g, "<br>")}</p>`;

  if (extra.length > 0) {
    text += `\n\n${t("Övriga uppgifter", "Other details")}:\n` + extra.map(([k, v]) => `${k}: ${v}`).join("\n");
    html +=
      `<p style="${FONT}"><strong>${t("Övriga uppgifter", "Other details")}</strong></p><table cellpadding="6" style="border-collapse:collapse;${FONT}">` +
      extra
        .map(([k, v]) => `<tr><td style="color:#5B636B;vertical-align:top">${escapeHtml(k)}</td><td>${escapeHtml(v).replace(/\n/g, "<br>")}</td></tr>`)
        .join("") +
      `</table>`;
  }

  if (attachments.length > 0) {
    text += `\n\n${t("Bilagor", "Attachments")} (${attachments.length}):\n` + attachments.map((a) => `${a.name} – ${a.url}`).join("\n");
    html +=
      `<p style="${FONT}"><strong>${t("Bilagor", "Attachments")} (${attachments.length})</strong></p><ul style="${FONT}">` +
      attachments
        .map((a) => {
          const size = formatSize(a.size, t);
          return `<li><a href="${escapeHtml(a.url)}">${escapeHtml(a.name)}</a>${size ? ` <span style="color:#5B636B">(${escapeHtml(size)})</span>` : ""}</li>`;
        })
        .join("") +
      `</ul>`;
  }

  if (includeSource && q.source) {
    text += `\n\n${t("Leadkälla", "Lead source")}: ${q.source}`;
    html += `<p style="${FONT};color:#5B636B;font-size:12px">${t("Leadkälla", "Lead source")}: ${escapeHtml(q.source)}</p>`;
  }

  return { text, html };
}

/** Mail to the company. Reply-to is the customer so "Svara" goes straight to them. */
export async function sendCompanyNotification(siteName: string, to: string, q: QuoteInput): Promise<MailResult> {
  const t = await recipientT(to);
  const body = table(q, t, { includeAttachments: true, includeSource: true });
  const intro = (site: string) => t(`Ny offertförfrågan via ${site}.`, `New quote request via ${site}.`);
  const reply = t("Svara direkt på detta mejl för att nå kunden.", "Reply to this email to reach the customer.");
  return sendMail({
    to,
    replyTo: q.email,
    subject: t(`Ny offertförfrågan: ${q.jobType} – ${q.name}`, `New quote request: ${q.jobType} – ${q.name}`),
    text: `${intro(siteName)}\n\n${body.text}\n\n${reply}`,
    html: `<p style="font-family:Arial,sans-serif">${intro(escapeHtml(siteName))}</p>${body.html}<p style="font-family:Arial,sans-serif;color:#5B636B;font-size:12px">${reply}</p>`,
  });
}

/** Receipt to the customer with a summary of what they sent. */
export function sendCustomerReceipt(siteName: string, q: QuoteInput, replyTo: string | null): Promise<MailResult> {
  // Kvittensen går till sajtens besökare och är alltid på svenska – därför ui-lang-ok nedan.
  const t = table(q, translator("sv"));
  return sendMail({
    to: q.email,
    ...(replyTo ? { replyTo } : {}),
    // ui-lang-ok
    subject: `Vi har tagit emot din förfrågan – ${siteName}`,
    // ui-lang-ok
    text: `Hej ${q.name}!\n\nTack för din förfrågan. Vi har tagit emot den och återkommer så snart vi kan.\n\nSammanfattning:\n${t.text}\n\nVänliga hälsningar\n${siteName}`,
    // ui-lang-ok
    html: `<p style="font-family:Arial,sans-serif">Hej ${escapeHtml(q.name)}!</p><p style="font-family:Arial,sans-serif">Tack för din förfrågan. Vi har tagit emot den och återkommer så snart vi kan.</p><p style="font-family:Arial,sans-serif"><strong>Sammanfattning</strong></p>${t.html}<p style="font-family:Arial,sans-serif">Vänliga hälsningar<br>${escapeHtml(siteName)}</p>`,
  });
}
