import { getAuth } from "@/app/session";

/**
 * Bewusst ein Formular mit voller Navigation statt einer Server Action: Next.js hält besuchte Seiten im
 * Speicher des Browsers, und dort würde der Zurück-Button sie wiederfinden.
 */
export async function POST() {
  await (await getAuth()).signOut();
  return new Response(null, { status: 303, headers: { Location: "/login" } });
}
