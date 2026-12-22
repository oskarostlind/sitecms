import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { memberships, siteRoles, sites, users, type MembershipRole } from "@/lib/db/schema";
import { createToken, TOKEN_TTL_HOURS, type TokenRow } from "@/lib/tokens";
import { sendMail } from "@/lib/mail";
import { inviteEmail, verifyEmail, resetEmail } from "@/lib/emails";
import { appUrl } from "@/lib/app-url";
import { logActivity } from "@/lib/audit";
import { isUiLang, type UiLang } from "@/lib/ui-lang";
import { getT, getUiLang } from "@/lib/ui-lang-server";
import type { AuthUser } from "@/lib/guard";

/**
 * Delad logik för konton och inbjudningar. Medvetet INTE en "use server"-fil:
 * exporterade funktioner härifrån går inte att anropa direkt från klienten,
 * så de kan anta att anroparen (en server action) redan har kontrollerat
 * behörigheten.
 */

export const MIN_PASSWORD_LENGTH = 10;
export const BCRYPT_COST = 12;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function isValidEmail(email: string): boolean {
  return email.length <= 254 && EMAIL_RE.test(email);
}

/** Lokaldelen av en adress ("anna" för anna@exempel.se) — standardnamn för nya konton. */
export function emailLocalPart(email: string): string {
  return email.split("@")[0] || email;
}

export function isMembershipRole(value: unknown): value is MembershipRole {
  return value === "owner" || value === "editor";
}

/**
 * Tillåter bara interna sökvägar som callbackUrl ("/admin/…", "/invite?…"),
 * aldrig "//annan-doman" eller absoluta URL:er.
 */
export function safeCallbackPath(value: unknown, fallback = "/admin"): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  return trimmed;
}

/** Skickar mejl och loggar fel (samt länken i utveckling) utan att kasta. */
async function deliver(to: string, content: { subject: string; text: string; html: string }, link: string) {
  const result = await sendMail({ to, ...content });
  if (!result.ok) {
    console.error(`[mail] kunde inte skicka "${content.subject}" till ${to}: ${result.error}`);
    if (process.env.NODE_ENV !== "production") {
      console.info(`[mail] länk (endast i utveckling): ${link}`);
    }
  }
  return result.ok;
}

/** Mejlen till ett befintligt konto följer valet som sparats på det, annars svenska. */
async function recipientLang(userId: string): Promise<UiLang> {
  const [row] = await db.select({ uiLang: users.uiLang }).from(users).where(eq(users.id, userId)).limit(1);
  return isUiLang(row?.uiLang) ? row.uiLang : "sv";
}

/** Som recipientLang, men en nyinbjuden utan val får inbjudarens nuvarande språk. */
async function inviteeLang(userId: string): Promise<UiLang> {
  const [row] = await db
    .select({ uiLang: users.uiLang, emailVerifiedAt: users.emailVerifiedAt })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (isUiLang(row?.uiLang)) return row.uiLang;
  return row?.emailVerifiedAt ? "sv" : getUiLang();
}

/** Länken i mejlet öppnar sidan på mejlets språk, även på en ny enhet (middleware.ts läser ?lang=). */
function withLang(url: string, lang: UiLang): string {
  return lang === "en" ? `${url}&lang=en` : url;
}

/** Skapar en ny verify-token och mejlar länken. Returnerar om mejlet gick iväg. */
export async function sendVerificationEmail(user: { id: string; email: string; name: string }): Promise<boolean> {
  const token = await createToken({ type: "verify", userId: user.id, email: user.email });
  const lang = await recipientLang(user.id);
  const url = withLang(`${await appUrl()}/verify?token=${encodeURIComponent(token)}`, lang);
  return deliver(user.email, verifyEmail({ name: user.name, url, lang }), url);
}

/** Skapar en ny reset-token och mejlar länken. Returnerar om mejlet gick iväg. */
export async function sendPasswordResetEmail(user: { id: string; email: string; name: string }): Promise<boolean> {
  const token = await createToken({ type: "reset", userId: user.id, email: user.email });
  const lang = await recipientLang(user.id);
  const url = withLang(`${await appUrl()}/reset?token=${encodeURIComponent(token)}`, lang);
  return deliver(user.email, resetEmail({ name: user.name, url, lang }), url);
}

export type InviteResult =
  | { ok: true; mailSent: boolean; email: string }
  | { ok: false; error: "invalid-email" | "already-member" | "site-not-found" | "invalid-role" };

/** En egen roll som kan sättas i inbjudan/rollbyte. */
export type InviteCustomRole = { id: string; name: string; description: string | null };

/**
 * Slår upp en egen roll MED villkoret att den tillhör sajten — tenant-
 * isoleringen ligger i frågan (och i den sammansatta främmande nyckeln i
 * migration 0016), inte bara i formulärets alternativ.
 */
export async function findSiteRole(siteId: string, roleId: string): Promise<InviteCustomRole | null> {
  const [row] = await db
    .select({ id: siteRoles.id, name: siteRoles.name, description: siteRoles.description })
    .from(siteRoles)
    .where(and(eq(siteRoles.id, roleId), eq(siteRoles.siteId, siteId)))
    .limit(1);
  return row ?? null;
}

/**
 * Bjuder in en adress till en sajt med en viss roll.
 *
 * - Saknas användaren skapas den (role customer, passwordHash null,
 *   namn = angivet namn eller e-postens lokaldel). Medlemskapet skapas
 *   först när inbjudan accepteras.
 * - Är adressen redan medlem på sajten avbryts inbjudan.
 * - En tidigare oanvänd inbjudan till samma sajt slutar gälla (createToken).
 */
export async function inviteToSite(input: {
  siteId: string;
  email: string;
  role: MembershipRole;
  /** Fas 4: egen roll (kräver role 'editor'). Måste tillhöra sajten. */
  customRoleId?: string | null;
  inviter: AuthUser;
  name?: string;
}): Promise<InviteResult> {
  const email = normalizeEmail(input.email);
  if (!isValidEmail(email)) return { ok: false, error: "invalid-email" };

  const [site] = await db.select({ id: sites.id, name: sites.name }).from(sites).where(eq(sites.id, input.siteId)).limit(1);
  if (!site) return { ok: false, error: "site-not-found" };

  let customRole: InviteCustomRole | null = null;
  if (input.customRoleId) {
    if (input.role !== "editor") return { ok: false, error: "invalid-role" };
    customRole = await findSiteRole(site.id, input.customRoleId);
    if (!customRole) return { ok: false, error: "invalid-role" };
  }

  let [user] = await db
    .select({ id: users.id, email: users.email, name: users.name })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (user) {
    const [membership] = await db
      .select({ id: memberships.id })
      .from(memberships)
      .where(and(eq(memberships.userId, user.id), eq(memberships.siteId, site.id)))
      .limit(1);
    if (membership) return { ok: false, error: "already-member" };
  } else {
    const name = input.name?.trim() || emailLocalPart(email);
    [user] = await db
      .insert(users)
      .values({ email, name, role: "customer", passwordHash: null, emailVerifiedAt: null, signupSource: "inbjudan" })
      .onConflictDoNothing()
      .returning({ id: users.id, email: users.email, name: users.name });
    if (!user) {
      // Någon annan skapade adressen samtidigt — läs den igen.
      [user] = await db
        .select({ id: users.id, email: users.email, name: users.name })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);
    }
  }

  const mailSent = await sendInviteMail({
    userId: user.id,
    email,
    site,
    role: input.role,
    customRole,
    inviter: input.inviter,
  });

  // Loggraden skrivs på den agerandes språk.
  const t = await getT();
  const roleWord =
    input.role === "owner"
      ? t("ägare", "owner")
      : customRole
        ? t(`rollen ${customRole.name}`, `the ${customRole.name} role`)
        : t("redaktör", "editor");
  await logActivity({
    userId: input.inviter.id,
    userEmail: input.inviter.email,
    siteId: site.id,
    action: "members.invite",
    detail: t(
      `Bjöd in ${email} som ${roleWord}${mailSent ? "" : " (mejlet kunde inte skickas)"}`,
      `Invited ${email} as ${roleWord}${mailSent ? "" : " (the email could not be sent)"}`,
    ),
  });

  return { ok: true, mailSent, email };
}

/** Skapar en ny invite-token (den gamla slutar gälla) och mejlar länken. */
export async function sendInviteMail(input: {
  userId: string;
  email: string;
  site: { id: string; name: string };
  role: MembershipRole;
  /** Egen roll som följer med vid accept (redan kontrollerad mot sajten av anroparen). */
  customRole?: InviteCustomRole | null;
  inviter: AuthUser;
}): Promise<boolean> {
  const customRole = input.role === "editor" ? (input.customRole ?? null) : null;
  const token = await createToken({
    type: "invite",
    userId: input.userId,
    email: input.email,
    siteId: input.site.id,
    membershipRole: input.role,
    customRoleId: customRole?.id ?? null,
    invitedByUserId: input.inviter.id,
  });
  const lang = await inviteeLang(input.userId);
  const url = withLang(`${await appUrl()}/invite?token=${encodeURIComponent(token)}`, lang);
  const content = inviteEmail({
    siteName: input.site.name,
    inviterName: input.inviter.name || input.inviter.email,
    role: input.role,
    customRole,
    url,
    expiresDays: Math.round(TOKEN_TTL_HOURS.invite / 24),
    lang,
  });
  return deliver(input.email, content, url);
}

/**
 * Skapar (eller uppgraderar) medlemskapet från en accepterad inbjudan.
 * Ett befintligt ägarskap nedgraderas aldrig av en redaktörsinbjudan, och ett
 * befintligt redaktörsmedlemskap byter inte egen roll av en inbjudan (det gör
 * ägaren under Medlemmar).
 *
 * Fas 4: tokenens custom_role_id följer med. Den sammansatta främmande
 * nyckeln (custom_role_id, site_id) gör att rollen alltid tillhör sajten.
 */
export async function grantMembershipFromInvite(token: TokenRow): Promise<void> {
  if (!token.siteId) return;
  const role: MembershipRole = token.membershipRole ?? "editor";
  const customRoleId = role === "editor" ? (token.customRoleId ?? null) : null;

  const [existing] = await db
    .select({ id: memberships.id, role: memberships.role })
    .from(memberships)
    .where(and(eq(memberships.userId, token.userId), eq(memberships.siteId, token.siteId)))
    .limit(1);

  if (!existing) {
    await db
      .insert(memberships)
      .values({ userId: token.userId, siteId: token.siteId, role, customRoleId })
      .onConflictDoNothing();
    return;
  }

  if (existing.role === "editor" && role === "owner") {
    await db
      .update(memberships)
      .set({ role: "owner", customRoleId: null, updatedAt: new Date() })
      .where(eq(memberships.id, existing.id));
  }
}
