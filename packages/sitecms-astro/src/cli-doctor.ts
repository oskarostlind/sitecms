/** Astro-specifika kontroller för `sitecms-astro doctor`. Läser filer, kör inget. */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ASTRO_CONFIG_NAMES, describeAstroConfig, hasSitecmsIntegration } from "./cli-helpers.js";
import { envFileValues } from "./cli-engine.js";

export type DoctorLine = { level: "ok" | "warn" | "info"; text: string; hint?: string };

function readJson(path: string): Record<string, unknown> | null {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Värdet för `name` ur miljön eller .env-filerna (senare filer vinner), annars tom sträng. */
function envValue(cwd: string, name: string, env: Record<string, string | undefined>): string {
  if ((env[name] ?? "").trim()) return (env[name] as string).trim();
  let value = "";
  for (const file of [".env", ".env.local", ".env.production", ".env.production.local"]) {
    const path = resolve(cwd, file);
    if (!existsSync(path)) continue;
    const found = envFileValues(readFileSync(path, "utf8"), name);
    if (found.length) value = found[found.length - 1];
  }
  return value.trim();
}

export function astroDoctorLines(cwd: string, env: Record<string, string | undefined> = process.env): DoctorLine[] {
  const lines: DoctorLine[] = [];
  const pkg = readJson(resolve(cwd, "package.json"));
  const deps = { ...((pkg?.dependencies as Record<string, string> | undefined) ?? {}), ...((pkg?.devDependencies as Record<string, string> | undefined) ?? {}) };
  if (!deps.astro) lines.push({ level: "warn", text: "astro finns inte i package.json", hint: "Det här ser inte ut som ett Astro-projekt. Kör doctor i projektets rotkatalog." });
  else lines.push({ level: "ok", text: `astro ${deps.astro} i package.json` });

  const configName = ASTRO_CONFIG_NAMES.find((n) => existsSync(resolve(cwd, n)));
  if (!configName) {
    lines.push({ level: "warn", text: "Hittar ingen astro.config.(mjs|ts|js)", hint: 'Skapa en och lägg till integrations: [sitecms()] (import sitecms from "sitecms-astro/integration").' });
    return lines;
  }
  const text = readFileSync(resolve(cwd, configName), "utf8");
  if (hasSitecmsIntegration(text)) lines.push({ level: "ok", text: `${configName}: sitecms() finns i integrations` });
  else lines.push({ level: "warn", text: `${configName}: sitecms() saknas`, hint: 'Kör `npx sitecms-astro init`, eller lägg till: import sitecms from "sitecms-astro/integration"; integrations: [sitecms()].' });

  const { adapter, output } = describeAstroConfig(text);
  if (adapter) lines.push({ level: "ok", text: `Adapter: ${adapter}() — rutterna /api/sitecms/events, /preview och /revalidate läggs till (output: ${output === "unknown" ? "static" : output})` });
  else if (output === "server") lines.push({ level: "warn", text: 'output: "server" men ingen adapter hittades i configen', hint: "Lägg till en adapter (npx astro add node)." });
  else lines.push({ level: "info", text: "Ingen adapter — rent statisk sajt: inga serverrutter. Besöksstatistik och live-förhandsgranskning kräver on-demand-rendering." });

  const hook = envValue(cwd, "SITECMS_DEPLOY_HOOK_URL", env);
  if (output !== "server") {
    if (hook) lines.push({ level: "ok", text: "SITECMS_DEPLOY_HOOK_URL är satt (revalidate-routen bygger om sajten)" });
    else if (adapter) lines.push({ level: "warn", text: "SITECMS_DEPLOY_HOOK_URL saknas och sidorna förrenderas (output: static)", hint: "Utan en deploy hook syns kundens ändringar först vid nästa bygge. Sätt den hos webbhotellet (revalidate-routen svarar annars med en förklaring)." });
    else lines.push({ level: "info", text: "Statisk sajt: använd webbhotellets deploy hook-URL direkt som revalidate-URL i sitecms (Integration i panelen)." });
  } else if (hook) {
    lines.push({ level: "info", text: "SITECMS_DEPLOY_HOOK_URL är satt (revalidate anropar den, trots output: server)" });
  }

  if (adapter === "node" && !/allowedDomains/.test(text)) {
    lines.push({
      level: "info",
      text: "security.allowedDomains saknas",
      hint: "Bakom en omvänd proxy litar Astro bara på x-forwarded-* när domänerna är angivna; annars blir besökarens IP proxyns och Origin-kontrollen kan neka POST.",
    });
  }
  return lines;
}
