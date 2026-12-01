/** Ersätter lib/auth.ts i permissions-db-test (se stubs.ts). */
export type TestUser = { id: string; email: string; name: string; role: "admin" | "customer" } | null;

declare global {
  // eslint-disable-next-line no-var
  var __permTestUser: TestUser | undefined;
}

export const googleAuthEnabled = false;

export async function auth() {
  const user = globalThis.__permTestUser;
  return user ? { user, expires: new Date(Date.now() + 3600_000).toISOString() } : null;
}

export async function signIn(): Promise<never> {
  throw new Error("signIn anropas inte i testet");
}

export async function signOut(): Promise<never> {
  throw new Error("signOut anropas inte i testet");
}

export const handlers = {
  GET: async () => new Response(null, { status: 404 }),
  POST: async () => new Response(null, { status: 404 }),
};

export class UnverifiedEmailError extends Error {
  code = "unverified";
}
