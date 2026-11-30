/**
 * Rena hjälpfunktioner för `sitecms-nuxt init` (ingen I/O), så att de kan
 * testas direkt. Ingår inte i paketets publika API.
 */

export type NuxtConfigEdit = {
  /**
   * `added`: modulen lades till. `present`: fanns redan. `manual`: filen går inte
   * att ändra säkert (ovanlig form), `text` är då oförändrad.
   */
  result: "added" | "present" | "manual";
  text: string;
};

const MODULE_NAME = "sitecms-nuxt";

/**
 * Lägger `'sitecms-nuxt'` först i `modules: [...]` i nuxt.config med så liten
 * ändring som möjligt (indrag, radslut och övriga rader bevaras):
 *
 * - finns modulen redan → inget ändras,
 * - finns exakt en `modules: [` på översta nivån → modulen läggs först i listan,
 * - saknas `modules` men filen har `defineNuxtConfig({` → `modules: ['sitecms-nuxt'],` läggs först i objektet,
 * - allt annat (flera/nästlade `modules`, ingen `defineNuxtConfig({`) → `manual`.
 */
export function addModuleToNuxtConfig(source: string): NuxtConfigEdit {
  if (/['"`]sitecms-nuxt['"`]/.test(source)) return { result: "present", text: source };
  const eol = source.includes("\r\n") ? "\r\n" : "\n";

  // `modules: [` först på en rad (flerradsform) eller inline i en enradig config.
  const keyRe = /(^|[{,])([ \t]*)modules[ \t]*:[ \t]*\[/gm;
  const matches = [...source.matchAll(keyRe)];
  if (matches.length > 1) return { result: "manual", text: source };

  if (matches.length === 1) {
    const m = matches[0];
    const at = (m.index ?? 0) + m[0].length;
    if (m[1] === "") {
      // Radens början: bara översta nivån i objektet (högst ett indrag), så att `$production: { modules: [...] }` inte rörs.
      if (m[2].length > 2 && !/^\t$/.test(m[2])) return { result: "manual", text: source };
    } else {
      // Inline: bara när modules står direkt i objektet i `defineNuxtConfig({ … })` på samma rad.
      const lineStart = source.lastIndexOf("\n", m.index ?? 0) + 1;
      const upto = source.slice(lineStart, (m.index ?? 0) + m[1].length);
      const call = upto.indexOf("defineNuxtConfig(");
      if (call < 0) return { result: "manual", text: source };
      let depth = 0;
      for (const ch of upto.slice(call + "defineNuxtConfig(".length)) {
        if (ch === "{" || ch === "[" || ch === "(") depth++;
        else if (ch === "}" || ch === "]" || ch === ")") depth--;
      }
      if (depth !== 1) return { result: "manual", text: source };
    }
    const rest = source.slice(at);
    const quoted = `'${MODULE_NAME}'`;
    let insert: string;
    if (/^\s*\]/.test(rest)) {
      insert = quoted;
    } else {
      const multi = rest.match(/^[ \t]*\r?\n([ \t]*)\S/);
      insert = multi ? `${eol}${multi[1]}${quoted},` : `${quoted}, `;
    }
    return { result: "added", text: `${source.slice(0, at)}${insert}${source.slice(at)}` };
  }

  const open = source.match(/defineNuxtConfig\(\s*\{/);
  if (!open || open.index === undefined) return { result: "manual", text: source };
  const at = open.index + open[0].length;
  const next = source.slice(at).match(/^[ \t]*\r?\n([ \t]*)\S/);
  if (next) {
    return { result: "added", text: `${source.slice(0, at)}${eol}${next[1]}modules: ['${MODULE_NAME}'],${source.slice(at)}` };
  }
  // `defineNuxtConfig({})` eller allt på en rad.
  return { result: "added", text: `${source.slice(0, at)} modules: ['${MODULE_NAME}'],${source.slice(at)}` };
}

/** true om .gitignore redan täcker en fil som heter exakt `.env`. */
export function gitignoreCoversEnv(text: string): boolean {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#") && !l.startsWith("!"))
    .some((p) => /^\/?(\*\*\/)?(\.env|\.env\*|\*\.env|\*\.env\*|\*)$/.test(p));
}

/** Lägger `.env` sist i .gitignore (bevarar radslut). null om den redan täcks. */
export function addEnvToGitignore(text: string): string | null {
  if (gitignoreCoversEnv(text)) return null;
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const sep = text === "" || text.endsWith("\n") ? "" : eol;
  return `${text}${sep}.env${eol}`;
}
