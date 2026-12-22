import {
  createServerClient,
  type CookieMethodsServer,
  type CookieOptionsWithName,
} from "@supabase/ssr";
import type { LoginResult, PasswordAuth } from "../application/login";
import type { User } from "../domain/user";

const isProduction = process.env.NODE_ENV === "production";

const cookieOptions: CookieOptionsWithName = {
  // Mit __Host- nimmt der Browser das Cookie nur von genau dieser Adresse an. Sonst könnte eine andere
  // Subdomain dem Nutzer eine fremde Session unterschieben. Das Präfix verlangt `secure`.
  name: isProduction ? "__Host-session" : "session",
  // Standard von @supabase/ssr ist false. JavaScript im Browser braucht die Session nicht.
  httpOnly: true,
  secure: isProduction,
  sameSite: "lax",
};

/** Supabase mit der Session aus den Cookies. Row Level Security gilt. Pro Request ein neuer Client. */
export function createSessionClient(cookies: CookieMethodsServer) {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
    { cookies, cookieOptions },
  );
}

export class SupabaseAuth implements PasswordAuth {
  private readonly auth;

  /**
   * Supabase Auth begrenzt Login und Erneuern pro IP und sähe sonst für alle Nutzer nur unseren Server. Wer
   * erfundene Sessions schickt, könnte so allen den Login sperren. Die IP des Nutzers glaubt Supabase nur mit
   * dem geheimen Schlüssel. Nur `auth` verlässt den Client: Für Daten gälte damit keine Row Level Security.
   */
  constructor(cookies: CookieMethodsServer, clientIp: string) {
    this.auth = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
      process.env.SUPABASE_SECRET_KEY ?? "",
      {
        cookies,
        cookieOptions,
        global: { headers: { "Sb-Forwarded-For": clientIp } },
      },
    ).auth;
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
