import { createClient } from "@supabase/supabase-js";
import type { LoginAttempts } from "../application/login";

/** Zählt in der Datenbank, weil sich mehrere Serverinstanzen keinen Speicher teilen. */
export const supabaseLoginAttempts: LoginAttempts = {
  async count(clientIp) {
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
      process.env.SUPABASE_SECRET_KEY ?? "",
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const { data } = await admin
      .rpc("count_login_attempt", {
        // Node meldet IPv4-Adressen je nach Socket als ::ffff:192.0.2.1.
        client_ip: clientIp.replace(/^::ffff:/i, ""),
      })
      .throwOnError();
    return data === true;
  },
};
