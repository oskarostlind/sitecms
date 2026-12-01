/**
 * Reserven för panelens poäng (översikten och "Dina sajter"): senaste sparade
 * raden i `seo_scores`, annars innehållspoängen räknad direkt från CMS-datan —
 * samma reserv som SEO & Trafik-fliken. Utan den visar en ny sajt "–" /
 * "Beräknas i natt" tills cronen eller "Räkna om" har skrivit en rad, medan
 * fliken redan visar ett tal.
 *
 * Ren logik utan databas: `index.ts` kopplar in de riktiga källorna och
 * `scripts/seo-score-test.ts` testar med påhittade.
 */

import type { Finding } from "./types";

export type ScoreOrLive = { score: number; findings: Finding[]; stored: boolean };

export type OrLiveSources = {
  /** Senaste sparade raden för en sajt, eller null. */
  latest(siteId: string): Promise<{ score: number; findings: Finding[] } | null>;
  /** Senaste sparade poäng per sajt (en query). */
  latestMany(siteIds: string[]): Promise<Map<string, number>>;
  /** Innehållspoängen räknad direkt (scoreContent(loadContentInput(siteId))). */
  live(siteId: string): Promise<{ score: number; findings: Finding[] }>;
};

export async function seoScoreOrLive(siteId: string, sources: OrLiveSources): Promise<ScoreOrLive> {
  const stored = await sources.latest(siteId);
  if (stored) return { score: stored.score, findings: stored.findings, stored: true };
  const live = await sources.live(siteId);
  return { score: live.score, findings: live.findings, stored: false };
}

/**
 * Som `latestMany`, men räknar innehållspoängen direkt för sajter utan sparad
 * rad. En sajt där det misslyckas saknas i kartan (visas som "–"), resten
 * påverkas inte.
 */
export async function scoresForSitesOrLive(siteIds: string[], sources: OrLiveSources): Promise<Map<string, number>> {
  const result = new Map(await sources.latestMany(siteIds));
  const missing = siteIds.filter((id) => !result.has(id));
  const live = await Promise.all(
    missing.map(async (id) => {
      try {
        return [id, (await sources.live(id)).score] as const;
      } catch (err) {
        console.error(`seo-score: kunde inte räkna innehållspoäng för ${id}`, err);
        return null;
      }
    }),
  );
  for (const entry of live) if (entry) result.set(entry[0], entry[1]);
  return result;
}
