import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import type { CookieMethodsServer } from "@supabase/ssr";
import {
  createSessionClient,
  SupabaseAuth,
} from "@/modules/identity/infrastructure/supabase-auth";
import { clientIp } from "./client-ip";

export async function getAuth() {
  return new SupabaseAuth(await sessionCookies(), clientIp(await headers()));
}

/** Datenbank und Storage mit den Rechten des angemeldeten Nutzers. */
export async function getSessionClient() {
  return createSessionClient(await sessionCookies());
}

async function sessionCookies(): Promise<CookieMethodsServer> {
  const store = await cookies();
  return {
    getAll: () => store.getAll(),
    setAll: (items) => {
      try {
        for (const { name, value, options } of items)
          store.set(name, value, options);
      } catch {
        // Server Components dürfen keine Cookies setzen. Dort hat proxy.ts die Session schon erneuert.
      }
    },
  };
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
