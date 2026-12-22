"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { clientIp } from "@/app/client-ip";
import { getAuth } from "@/app/session";
import { login } from "@/modules/identity/application/login";
import { supabaseLoginAttempts } from "@/modules/identity/infrastructure/supabase-login-attempts";

export type LoginState = { message: string; email: string } | null;

const MESSAGES = {
  wrong_credentials: "E-Mail oder Passwort ist falsch.",
  too_many_attempts:
    "Zu viele Versuche. Versuche es in fünf Minuten noch einmal.",
};

export async function loginAction(
  _previous: LoginState,
  form: FormData,
): Promise<LoginState> {
  const email = String(form.get("email") ?? "");
  const password = String(form.get("password") ?? "");

  const result = await login(
    { email, password, clientIp: clientIp(await headers()) },
    { auth: await getAuth(), attempts: supabaseLoginAttempts },
  );
  if (result !== "ok") return { message: MESSAGES[result], email };
  // Immer die Startseite. Ein Ziel aus der URL könnte auf eine fremde Seite zeigen.
  redirect("/");
}
