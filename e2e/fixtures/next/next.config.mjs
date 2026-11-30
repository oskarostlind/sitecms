import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { previewFrameHeaders } from "sitecms-next/preview";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

/** @type {import('next').NextConfig} */
const nextConfig = {
  // sitecms-next länkas in från packages/ (utanför fixturen) — låt spårningen se hela repot.
  outputFileTracingRoot: root,
  async headers() {
    // Låt panelen bädda in sajten i live-förhandsgranskningen (README, steg 4).
    // `previewFrameHeaders` tillåter origin för CMS_API_URL (panelen).
    // E2E_PANEL_ORIGINS: extra panel-adresser (kommaseparerade) som e2e-testet bäddar in sajten från.
    const extra = (process.env.E2E_PANEL_ORIGINS ?? "").split(",").filter(Boolean);
    const api = (process.env.CMS_API_URL ?? "").replace(/\/+$/, "");
    return [{ source: "/:path*", headers: previewFrameHeaders(extra.length ? [api, ...extra] : undefined) }];
  },
};

export default nextConfig;
