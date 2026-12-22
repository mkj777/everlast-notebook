import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { SupabaseAuth } from "@/modules/identity/infrastructure/supabase-auth";

export async function getAuth() {
  const store = await cookies();
  return new SupabaseAuth({
    getAll: () => store.getAll(),
    setAll: (items) => {
      try {
        for (const { name, value, options } of items)
          store.set(name, value, options);
      } catch {
        // Server Components dürfen keine Cookies setzen. Dort hat proxy.ts die Session schon erneuert.
      }
    },
  });
}

/**
 * Der angemeldete Nutzer, sonst geht es zum Login. proxy.ts schützt schon alle Seiten und API-Routen.
 * Trotzdem gehört der Aufruf vor jeden Datenzugriff und in jede Server Action: Eine Action lässt sich
 * auch über die öffentliche Login-Seite aufrufen, und dort hält der Proxy niemanden auf.
 */
export const requireUser = cache(async () => {
  // Nie im Voraus rendern, auch nicht pro Session: Nutzerdaten gehören in keinen Cache.
  await connection();
  const user = await (await getAuth()).currentUser();
  return user ?? redirect("/login");
});
