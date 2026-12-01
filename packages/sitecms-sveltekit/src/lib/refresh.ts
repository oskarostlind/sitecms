/**
 * Vilken funktion förhandsgranskningen hämtar om sidans data med (intern modul).
 *
 * SvelteKit 3 har `refreshAll` och har fasat ut `invalidateAll` (som också
 * nollställer `page.state`); SvelteKit 2 har bara `invalidateAll` (och nyare
 * 2.x även `refreshAll`). Modulen `$app/navigation` skickas in som ett objekt och
 * slås upp med en nyckel vid körning, så att bundlern aldrig ser en namngiven
 * import av en export som saknas (ingen varning på Kit 2) och inget utfasat
 * anropas på Kit 3.
 */

type NavigationLike = object;
type Refresh = () => Promise<void>;

function member(mod: NavigationLike, name: string): unknown {
  try {
    return (mod as Record<string, unknown>)[name];
  } catch {
    return undefined;
  }
}

/** `refreshAll` när den finns, annars `invalidateAll`, annars en omladdning av sidan. */
export function pickRefresh(mod: NavigationLike): Refresh {
  for (const name of ["refreshAll", "invalidateAll"]) {
    const fn = member(mod, name);
    if (typeof fn === "function") return () => Promise.resolve((fn as Refresh)());
  }
  return async () => {
    if (typeof location !== "undefined") location.reload();
  };
}
