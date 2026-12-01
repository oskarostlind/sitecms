import { getEntries } from "sitecms-next";

// Samlingen "medarbetare" skapas av e2e-scenariot 14-collections (schema-sync v2). Innan dess finns den
// inte (404 från API:t) — sidan visar då en tom lista i stället för att fälla bygget.
async function load() {
  try {
    return await getEntries("medarbetare");
  } catch {
    return [];
  }
}

export default async function Staff() {
  const entries = await load();
  return (
    <main>
      <h1>Medarbetare</h1>
      <ul data-testid="entries">
        {entries.map((entry) => (
          <li key={entry.id} data-testid="entry">
            <strong data-testid="entry-title">{entry.title}</strong> — <span data-testid="entry-roll">{String(entry.data.roll ?? "")}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
