// publish-order.mjs: beroendeordning, blockerade paket och att bara workspaces räknas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { blockedBy, internalDepsOf, publishOrder, workspaces } from "./publish-order.mjs";

/** Ett tillfälligt packages/ med de givna paketen. */
function fixture(order, pkgs, extra = {}) {
  const root = mkdtempSync(join(tmpdir(), "publish-order-"));
  writeFileSync(join(root, "package.json"), JSON.stringify({ private: true, workspaces: order }));
  for (const [dir, pkg] of Object.entries({ ...pkgs, ...extra })) {
    mkdirSync(join(root, dir), { recursive: true });
    writeFileSync(join(root, dir, "package.json"), JSON.stringify(pkg));
  }
  return root;
}

test("repots egna paket: alla fem, sitecms-js först", () => {
  const dirs = publishOrder(workspaces()).map((p) => p.dir);
  assert.deepEqual([...dirs].sort(), ["sitecms-astro", "sitecms-js", "sitecms-next", "sitecms-nuxt", "sitecms-sveltekit"]);
  assert.equal(dirs[0], "sitecms-js");
  for (const p of workspaces()) {
    if (p.name === "sitecms-js") continue;
    assert.deepEqual(p.internal.map((d) => d.name), ["sitecms-js"], `${p.name} beror på kärnan`);
  }
  assert.ok(!dirs.includes("sitecms"), "inget paket heter sitecms (npm avvisade namnet; CLI:t heter sitecms-js)");
});

test("ordning: beroenden först oavsett ordningen i workspaces; cirkel kastar", () => {
  const root = fixture(["b", "a", "c"], {
    a: { name: "a", version: "1.0.0" },
    b: { name: "b", version: "1.0.0", dependencies: { a: "^1.0.0" } },
    c: { name: "c", version: "1.0.0", peerDependencies: { b: "^1.0.0" } },
  });
  try {
    assert.deepEqual(publishOrder(workspaces(root)).map((p) => p.dir), ["a", "b", "c"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
  const loop = fixture(["x", "y"], {
    x: { name: "x", version: "1.0.0", dependencies: { y: "1" } },
    y: { name: "y", version: "1.0.0", dependencies: { x: "1" } },
  });
  try {
    assert.throws(() => publishOrder(workspaces(loop)), /Cirkelberoende/);
  } finally {
    rmSync(loop, { recursive: true, force: true });
  }
});

test("blockedBy: en misslyckad kärna stoppar alla beroende (även indirekt), inte de oberoende", () => {
  const root = fixture(
    ["core", "next", "astro", "plugin"],
    {
      core: { name: "core", version: "1.0.0" },
      next: { name: "next-adapter", version: "1.0.0", dependencies: { core: "^1.0.0" } },
      astro: { name: "astro-adapter", version: "1.0.0", dependencies: { core: "^1.0.0" } },
      plugin: { name: "plugin", version: "1.0.0", dependencies: { "astro-adapter": "^1.0.0" } },
    },
    // Ett paket under packages/ som inte är en workspace (som platshållaren `sitecms`) räknas inte.
    { sitecms: { name: "sitecms", version: "0.0.1" } },
  );
  try {
    const pkgs = workspaces(root);
    assert.deepEqual(pkgs.map((p) => p.dir), ["core", "next", "astro", "plugin"]);
    assert.deepEqual(internalDepsOf(pkgs, "plugin").sort(), ["astro", "core"]);
    assert.deepEqual(blockedBy(pkgs, "astro", ["core"]), ["core"]);
    assert.deepEqual(blockedBy(pkgs, "plugin", ["core"]), ["core"], "indirekt beroende");
    assert.deepEqual(blockedBy(pkgs, "plugin", ["astro"]), ["astro"]);
    assert.deepEqual(blockedBy(pkgs, "next", ["astro"]), [], "next beror inte på astro");
    assert.deepEqual(blockedBy(pkgs, "astro", ["next-adapter"]), [], "namn går också");
    assert.deepEqual(blockedBy(pkgs, "core", ["next", "astro"]), []);
    assert.throws(() => blockedBy(pkgs, "saknas", []), /Okänt paket/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("publish-packages.sh: alla i ordning; en misslyckad publicering stoppar bara de beroende och ger exit 1", async () => {
  const { spawnSync } = await import("node:child_process");
  const { readFileSync, existsSync, chmodSync } = await import("node:fs");
  const { fileURLToPath } = await import("node:url");
  const script = fileURLToPath(new URL("./publish-packages.sh", import.meta.url));
  const bin = mkdtempSync(join(tmpdir(), "fake-npm-"));
  // Låtsas-npm: view svarar att beroendet finns, run/test går igenom, publish loggas (och kan misslyckas).
  writeFileSync(
    join(bin, "npm"),
    [
      "#!/bin/sh",
      'case "$1" in',
      "  view) echo '\"9.9.9\"'; exit 0 ;;",
      '  run|test) echo "$(basename "$PWD") $1" >> "$STEPS"; exit 0 ;;',
      '  publish) name=$(basename "$PWD"); if [ "$name" = "$FAIL" ]; then exit 1; fi; echo "$name $*" >> "$LOG"; exit 0 ;;',
      "esac",
      "exit 2",
      "",
    ].join("\n"),
  );
  chmodSync(join(bin, "npm"), 0o755);
  const all = "sitecms-js sitecms-next sitecms-astro sitecms-nuxt sitecms-sveltekit";
  let n = 0;
  const runWith = (packages, fail) => {
    n++;
    const log = join(bin, `log-${n}`);
    const steps = join(bin, `steps-${n}`);
    const res = spawnSync("bash", [script], {
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, PACKAGES: packages, FAIL: fail, LOG: log, STEPS: steps, NPM_PUBLISH_FLAGS: "--dry-run" },
      encoding: "utf8",
    });
    const lines = existsSync(log) ? readFileSync(log, "utf8").trim().split("\n") : [];
    return { code: res.status, out: res.stdout + res.stderr, published: lines.map((l) => l.split(" ")[0]), flags: lines[0]?.split(" ").slice(1) };
  };
  try {
    const ok = runWith(all, "");
    assert.equal(ok.code, 0, ok.out);
    assert.deepEqual(ok.published, all.split(" "));
    assert.deepEqual(ok.flags, ["publish", "--dry-run"]);

    const core = runWith(all, "sitecms-js");
    assert.equal(core.code, 1);
    assert.deepEqual(core.published, [], "inget publiceras när kärnan misslyckas");
    assert.match(core.out, /Hoppar över sitecms-astro: beror på sitecms-js/);

    const next = runWith(all, "sitecms-next");
    assert.equal(next.code, 1);
    assert.deepEqual(next.published, ["sitecms-js", "sitecms-astro", "sitecms-nuxt", "sitecms-sveltekit"], "oberoende adaptrar publiceras ändå");
    assert.match(next.out, /sitecms-next kunde inte publiceras/);

    // Ett paket utan ny version finns inte i PACKAGES (planen hoppar över det) — resten publiceras.
    const skipCore = runWith("sitecms-astro sitecms-nuxt", "");
    assert.equal(skipCore.code, 0, skipCore.out);
    assert.deepEqual(skipCore.published, ["sitecms-astro", "sitecms-nuxt"]);
    const empty = runWith("", "");
    assert.equal(empty.code, 0);
    assert.match(empty.out, /Publicerade: inga/);
  } finally {
    rmSync(bin, { recursive: true, force: true });
  }
});
