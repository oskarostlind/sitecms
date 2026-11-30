/**
 * Minimal transactional e-mail via Resend's REST API (no SDK dependency).
 * Requires RESEND_API_KEY and MAIL_FROM (e.g. "Offert <offert@dindoman.se>").
 * Never throws — callers get a result they can store on the record.
 */

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { e2eEnabled, e2eOutboxDir } from "@/lib/e2e";

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
};

export type MailResult = { ok: true; id: string | null } | { ok: false; error: string; skipped?: boolean };

export function mailConfigured(): boolean {
  if (e2eOutboxDir()) return true;
  return Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);
}

/**
 * Testläge (lib/e2e.ts): skriv mejlet som en JSON-fil i outboxen i stället för
 * att skicka det, så att e2e-testerna kan läsa ut inbjudningslänkar m.m.
 * Avstängt överallt utom i e2e-harnessen.
 */
async function writeToE2eOutbox(dir: string, message: MailMessage): Promise<MailResult> {
  try {
    await mkdir(dir, { recursive: true });
    const id = `${Date.now()}-${randomUUID().slice(0, 8)}`;
    await writeFile(join(dir, `${id}.json`), JSON.stringify({ id, at: new Date().toISOString(), ...message }, null, 2));
    return { ok: true, id };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function sendMail(message: MailMessage): Promise<MailResult> {
  const outbox = e2eEnabled() ? e2eOutboxDir() : null;
  if (outbox) return writeToE2eOutbox(outbox, message);

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  if (!apiKey || !from) {
    return { ok: false, skipped: true, error: "RESEND_API_KEY/MAIL_FROM saknas" };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html,
        ...(message.replyTo ? { reply_to: message.replyTo } : {}),
      }),
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => null)) as { id?: string; message?: string } | null;
    if (!res.ok) {
      return { ok: false, error: `Resend ${res.status}: ${data?.message ?? "okänt fel"}` };
    }
    return { ok: true, id: data?.id ?? null };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  } finally {
    clearTimeout(timeout);
  }
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
