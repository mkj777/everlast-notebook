import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";
import type { LoginResult, PasswordAuth } from "../application/login";
import type { User } from "../domain/user";

/** Supabase mit der Session aus den Cookies. Row Level Security gilt. Pro Request ein neuer Client. */
export function createSessionClient(cookies: CookieMethodsServer) {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
    {
      cookies,
      cookieOptions: {
        // Standard von @supabase/ssr ist false. JavaScript im Browser braucht die Session nicht.
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
      },
    },
  );
}

export class SupabaseAuth implements PasswordAuth {
  private readonly auth;

  constructor(cookies: CookieMethodsServer) {
    this.auth = createSessionClient(cookies).auth;
  }

  /** Fragt den Auth-Server, statt dem Inhalt des Cookies zu vertrauen. */
  async currentUser(): Promise<User | null> {
    const { data } = await this.auth.getUser();
    return data.user && { id: data.user.id, email: data.user.email ?? "" };
  }

  async signIn(email: string, password: string): Promise<LoginResult> {
    const { error } = await this.auth.signInWithPassword({ email, password });
    if (!error) return "ok";
    if (error.status === 429) return "too_many_attempts";
    // Alle Gründe gleich behandeln, auch ein gesperrtes Konto. Sonst verrät die Antwort, dass es existiert.
    if (error.status && error.status >= 400 && error.status < 500)
      return "wrong_credentials";
    throw error;
  }

  /** Beendet nur diese Session. Andere Geräte bleiben angemeldet. */
  async signOut(): Promise<void> {
    const { error } = await this.auth.signOut({ scope: "local" });
    if (error) throw error;
  }
}
