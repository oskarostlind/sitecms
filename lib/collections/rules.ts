/**
 * Rena regler för samlingar som inte är validering: fältsammanslagning vid
 * schema-sync, ordning och sammanfattningar. Inga beroenden — testas i
 * scripts/collections-test.ts.
 */
import type { CollectionField } from "./types";

/** JSON med sorterade nycklar — jsonb i Postgres sparar inte objektnycklarnas ordning. */
export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

export function fieldSignature(fields: CollectionField[]): string {
  return stableStringify(fields);
}

export type MergedFields = {
  /** Deklarerade fält i ordning, följda av dolda (orphan) fält. */
  fields: CollectionField[];
  /** Fält som inte längre deklareras och behålls dolda (prune = false). */
  hiddenKeys: string[];
  /** Fält som tas bort helt, även ur posternas data (prune = true). */
  prunedKeys: string[];
};

/**
 * Nya `collections.fields` efter en sync. Deklarerade fält vinner (ett
 * tidigare dolt fält som deklareras igen blir synligt). Fält som försvunnit
 * ur deklarationen döljs (`hidden: true`) eller, med prune, tas bort.
 */
export function mergeCollectionFields(
  stored: CollectionField[],
  declared: CollectionField[],
  prune: boolean,
): MergedFields {
  const declaredKeys = new Set(declared.map((field) => field.key));
  const fields: CollectionField[] = declared.map((field) => {
    const { hidden: _hidden, ...rest } = field;
    return { ...rest };
  });
  const hiddenKeys: string[] = [];
  const prunedKeys: string[] = [];
  for (const field of stored) {
    if (declaredKeys.has(field.key)) continue;
    if (prune) {
      prunedKeys.push(field.key);
    } else {
      fields.push({ ...field, hidden: true });
      hiddenKeys.push(field.key);
    }
  }
  return { fields, hiddenKeys, prunedKeys };
}

/** Ny ordning för en flytt ett steg upp/ner, eller null om posten redan står först/sist. */
export function moveInOrder(ids: string[], id: string, direction: "up" | "down"): string[] | null {
  const index = ids.indexOf(id);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index === -1 || target < 0 || target >= ids.length) return null;
  const next = [...ids];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/**
 * Ny fullständig ordning där `subset` (t.ex. posterna på en sida i listan)
 * fått ny inbördes ordning men behåller de platser de hade. Null om subset
 * innehåller okända id:n eller dubbletter.
 */
export function applySubsetOrder(fullIds: string[], subset: string[]): string[] | null {
  const inSubset = new Set(subset);
  if (inSubset.size !== subset.length) return null;
  const known = new Set(fullIds);
  if (subset.some((id) => !known.has(id))) return null;
  const queue = [...subset];
  return fullIds.map((id) => (inSubset.has(id) ? queue.shift()! : id));
}

/** Är `ordered` exakt samma mängd id:n som `current` (inga saknade, okända eller dubbletter)? */
export function isCompleteOrder(current: string[], ordered: string[]): boolean {
  if (ordered.length !== current.length) return false;
  const known = new Set(current);
  const seen = new Set<string>();
  for (const id of ordered) {
    if (!known.has(id) || seen.has(id)) return false;
    seen.add(id);
  }
  return true;
}

export type CollectionSyncReport = {
  created: number;
  /** Bara samlingar där något faktiskt ändrades räknas. */
  updated: number;
  pruned: { collections: number; fields: number };
  /** Dolda fält (finns i CMS:et men inte i deklarationen), med data kvar. */
  orphans: { collection: string; field: string }[];
  /** Samlingar i CMS:et som inte finns i deklarationen (och inte togs bort). */
  orphanCollections: string[];
};

/** "Synkade samlingar: 1 skapad, 2 uppdaterade, 3 fält dolda" */
export function describeCollectionSync(report: CollectionSyncReport): string {
  const parts: string[] = [];
  if (report.created) parts.push(`${report.created} ${report.created === 1 ? "skapad" : "skapade"}`);
  if (report.updated) parts.push(`${report.updated} ${report.updated === 1 ? "uppdaterad" : "uppdaterade"}`);
  if (report.pruned.collections) parts.push(`${report.pruned.collections} borttagna`);
  if (report.pruned.fields) parts.push(`${report.pruned.fields} fält borttagna`); // ui-lang-ok: API/CLI
  if (report.orphans.length) parts.push(`${report.orphans.length} fält dolda (datat finns kvar)`); // ui-lang-ok: API/CLI
  if (report.orphanCollections.length) parts.push(`${report.orphanCollections.length} finns bara i CMS:et`);
  return `Synkade samlingar: ${parts.length ? parts.join(", ") : "inga ändringar"}`; // ui-lang-ok: API/CLI
}
