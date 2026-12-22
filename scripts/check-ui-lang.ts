/**
 * Kontrollerar att panelens texter finns på båda språken (docs/PANELSPRAK.md):
 *
 *   npm run test:ui-lang                     hela panelen
 *   npm run test:ui-lang -- <fil|katalog> …  bara de angivna
 *
 * Rapporterar synlig text som inte står i t(…) eller tx(…): text i JSX, textattribut (label, title …)
 * och strängar med å, ä eller ö. Undantag för en rad: kommentaren `ui-lang-ok` på samma rad eller raden före.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";

const ROOT = process.cwd();
const SCOPE = [
  "app/(sv)/admin", "app/(sv)/login", "app/(sv)/signup", "app/(sv)/forgot", "app/(sv)/reset", "app/(sv)/invite",
  "app/(sv)/verify", "components/admin", "components/auth", "components/collections", "components/content",
  "components/ui", "lib/actions", "lib/seo-score", "lib/content", "lib/permissions", "lib/collections", "lib/i18n",
  "lib/billing", "lib/audit-labels.ts", "lib/undo-data.ts", "lib/emails.ts", "lib/quote-mail.ts",
  "lib/account-flows.ts", "lib/auth-actions.ts", "app/api/upload",
];
/** Bara för sitecms egna administratörer, eller svar i API:er och loggar. */
const SKIP = [
  "app/(sv)/admin/anvandare", "app/(sv)/admin/aktivitet", "app/(sv)/admin/tillvaxt", "components/admin/AdminUserForm.tsx",
  "components/admin/UserBillingControls.tsx", "lib/actions/users.ts", "lib/actions/billing-admin.ts",
  "lib/collections/sync.ts",
  // Testdata för behörighetsmatrisen (scripts/permissions-*.ts), visas inte i panelen.
  "lib/permissions/matrix.ts",
];
const TEXT_ATTRIBUTES = new Set([
  "label", "title", "description", "placeholder", "alt", "aria-label", "hint", "pendingText", "confirmText", "heading",
  "brandHeading", "caption", "emptyText", "help",
]);
/** Namn och tecken som är lika på båda språken. */
const SAME = /^(sitecms|Google|SEO|API|URL|Admin|Integration|Media|Status|Solo|Studio|Byrå|Hobby|Next\.js|Astro|Nuxt|SvelteKit|JavaScript|kr|px|MB|KB|OK|AI|LCP|CLS|INP|ID|HTML|JSON|Webhook|[\s\d\W_])*$/i;

type Finding = { file: string; line: number; text: string };

function filesIn(path: string): string[] {
  if (!existsSync(path)) throw new Error(`Finns inte: ${path}`);
  if (statSync(path).isFile()) return [path];
  return readdirSync(path).flatMap((name) => filesIn(join(path, name)));
}

function check(file: string): Finding[] {
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const lines = source.text.split("\n");
  const findings: Finding[] = [];

  const report = (node: ts.Node, text: string) => {
    const line = source.getLineAndCharacterOfPosition(node.getStart()).line;
    if (lines[line].includes("ui-lang-ok") || lines[line - 1]?.includes("ui-lang-ok")) return;
    findings.push({ file: relative(ROOT, file), line: line + 1, text: text.trim().replace(/\s+/g, " ").slice(0, 90) });
  };

  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) || ts.isTypeNode(node)) return;
    if (ts.isCallExpression(node)) {
      const callee = node.expression.getText();
      if (callee === "tx" || (callee === "t" && node.arguments.length === 2)) {
        // Uttryck i mallsträngar kan innehålla egna texter.
        for (const arg of node.arguments) if (ts.isTemplateExpression(arg)) arg.templateSpans.forEach((span) => visit(span.expression));
        if (node.arguments.length === 2 && node.arguments[0].getText() === node.arguments[1].getText() && !SAME.test(node.arguments[0].getText())) return;
        return;
      }
      if (/^console\./.test(callee) || callee === "Error") return;
    }
    if (ts.isNewExpression(node) && /Error$/.test(node.expression.getText())) return;
    if (ts.isJsxText(node)) {
      const text = node.text.replace(/&[a-z]+;/g, " ");
      if (/\p{L}/u.test(text) && !SAME.test(text)) report(node, text);
      return;
    }
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      const attribute = ts.isJsxAttribute(node.parent) ? node.parent.name.getText() : null;
      const swedish = /[åäöÅÄÖ]/.test(node.text);
      if (swedish || (attribute && TEXT_ATTRIBUTES.has(attribute) && /\p{L}/u.test(node.text) && !SAME.test(node.text))) report(node, node.text);
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return findings;
}

const wanted = process.argv.slice(2);
const files = (wanted.length ? wanted : SCOPE)
  .flatMap((path) => filesIn(join(ROOT, path)))
  .filter((file) => /\.tsx?$/.test(file) && !SKIP.some((skip) => relative(ROOT, file).startsWith(skip)));
const findings = files.flatMap(check);
for (const f of findings) console.log(`${f.file}:${f.line}  ${f.text}`);
console.log(findings.length ? `\n${findings.length} texter saknar engelska` : `ui-lang: ${files.length} filer ok`);
process.exitCode = findings.length ? 1 : 0;
