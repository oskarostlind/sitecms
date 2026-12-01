import { notFound } from "next/navigation";
import { requireUser } from "@/lib/guard";

/**
 * Fångar adresser under /admin som inte matchar någon sida (t.ex.
 * /admin/sites/<id>/finns-inte), så att app/(sv)/admin/not-found.tsx visas i
 * panelens ram i stället för den globala 404-sidan. Catch-all har lägst
 * prioritet; alla riktiga sidor matchar före den. Utloggade skickas till
 * inloggningen som på övriga panelsidor.
 */
export default async function AdminUnknownPage() {
  await requireUser();
  notFound();
}
