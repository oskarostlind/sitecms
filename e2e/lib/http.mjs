/**
 * HTTP-klient med cookie-burk för tester på HTTP-nivå (utan webbläsare):
 * inloggning via Auth.js egna endpoints (csrf + credentials-callback), samma sak
 * som webbläsaren gör, och sedan vanliga anrop med sessionscookien.
 */
export class Session {
  constructor(base) {
    this.base = base.replace(/\/$/, "");
    this.jar = new Map();
  }

  cookieHeader() {
    return [...this.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  }

  /** Alla redirects följs inte automatiskt: `res.status`/`res.headers.get("location")` är det panelen svarade. */
  async fetch(path, { method = "GET", headers = {}, json, form, body, follow = false, timeout = 30000 } = {}) {
    let url = path.startsWith("http") ? path : `${this.base}${path}`;
    const h = { ...headers };
    const cookie = this.cookieHeader();
    if (cookie) h.cookie = cookie;
    let payload = body;
    if (json !== undefined) {
      h["content-type"] = "application/json";
      payload = JSON.stringify(json);
    } else if (form) {
      h["content-type"] = "application/x-www-form-urlencoded";
      payload = new URLSearchParams(form).toString();
    }
    for (let hop = 0; hop < 8; hop++) {
      const res = await fetch(url, { method, headers: h, body: payload, redirect: "manual", signal: AbortSignal.timeout(timeout) });
      for (const line of res.headers.getSetCookie?.() ?? []) {
        const [pair, ...attrs] = line.split(";");
        const eq = pair.indexOf("=");
        const name = pair.slice(0, eq).trim();
        const value = pair.slice(eq + 1).trim();
        const expired = attrs.some((a) => /^\s*max-age=0\s*$/i.test(a)) || attrs.some((a) => /^\s*expires=/i.test(a) && new Date(a.split("=")[1]).getTime() < Date.now());
        if (expired || value === "") this.jar.delete(name);
        else this.jar.set(name, value);
      }
      const location = res.headers.get("location");
      if (follow && location && res.status >= 300 && res.status < 400) {
        url = new URL(location, url).toString();
        if (res.status === 303 || ((res.status === 301 || res.status === 302) && method === "POST")) {
          method = "GET";
          payload = undefined;
          delete h["content-type"];
        }
        h.cookie = this.cookieHeader();
        continue;
      }
      return res;
    }
    throw new Error(`För många omdirigeringar för ${path}`);
  }

  async json(path, opts) {
    const res = await this.fetch(path, opts);
    let data = null;
    try {
      data = await res.json();
    } catch {
      // inte JSON
    }
    return { status: res.status, headers: res.headers, data };
  }

  async text(path, opts) {
    const res = await this.fetch(path, opts);
    return { status: res.status, headers: res.headers, text: await res.text() };
  }
}

/** Loggar in via Auth.js (csrf + credentials-callback) och verifierar sessionen. Kastar vid fel. */
export async function loginSession(panelUrl, email, password) {
  const session = new Session(panelUrl);
  const { data: csrf } = await session.json("/api/auth/csrf");
  if (!csrf?.csrfToken) throw new Error("Inget csrfToken från /api/auth/csrf");
  await session.fetch("/api/auth/callback/credentials", {
    method: "POST",
    form: { csrfToken: csrf.csrfToken, email, password, callbackUrl: `${panelUrl}/admin` },
  });
  const { data } = await session.json("/api/auth/session");
  if (data?.user?.email?.toLowerCase() !== email.toLowerCase()) {
    throw new Error(`Inloggningen som ${email} misslyckades (sessionen: ${JSON.stringify(data)})`);
  }
  return session;
}

/** Försöker logga in och returnerar true/false i stället för att kasta (för nekade inloggningar). */
export async function canLogin(panelUrl, email, password) {
  try {
    await loginSession(panelUrl, email, password);
    return true;
  } catch {
    return false;
  }
}
