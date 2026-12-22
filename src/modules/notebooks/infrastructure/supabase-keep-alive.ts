import { createClient } from "@supabase/supabase-js";

/** Eine kleine Abfrage, die nichts ändert und nichts zurückgibt. Wirft, wenn die Datenbank fehlt. */
export async function touchDatabase(): Promise<void> {
  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.SUPABASE_SECRET_KEY ?? "",
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  await admin.from("notebooks").select("id").limit(1).throwOnError();
}
