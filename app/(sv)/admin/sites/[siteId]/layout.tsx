import { publishDueLazily } from "@/lib/content/store";
import { getSiteRole, requireUser } from "@/lib/guard";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Sajtens panel. Publicerar förfallna schemalagda utkast när panelen laddas
 * för sajten (lat publicering, docs/RELEASE-1.0.md fas 1) — en indexerad
 * fråga när inget är schemalagt. Vyerna som visar utkast (översikt, listor,
 * redigerare) gör samma sak själva, eftersom layouten inte körs om vid
 * navigering mellan sajtens sidor.
 *
 * Bara för medlemmar (och admin): medlemskapet kontrolleras FÖRST, så att en
 * inloggad användare utan åtkomst inte kan sätta igång skrivningar på någon
 * annans sajt genom att öppna adressen (granskningen, fynd 11). Ingen
 * redirect här — varje sida kontrollerar sin behörighet själv och svarar som
 * förut.
 */
export default async function SiteLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  if (UUID_PATTERN.test(siteId)) {
    const user = await requireUser();
    if (await getSiteRole(user, siteId)) await publishDueLazily(siteId);
  }
  return children;
}
