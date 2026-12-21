"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/app/session";
import { login } from "@/modules/identity/application/login";
import { supabaseLoginAttempts } from "@/modules/identity/infrastructure/supabase-login-attempts";

export type LoginState = { message: string; email: string } | null;

const MESSAGES = {
  wrong_credentials: "E-Mail oder Passwort ist falsch.",
  too_many_attempts:
    "Zu viele Versuche. Bitte in fünf Minuten noch einmal probieren.",
};

export async function loginAction(
  _previous: LoginState,
  form: FormData,
): Promise<LoginState> {
  const email = String(form.get("email") ?? "");
  const password = String(form.get("password") ?? "");
  // Vercel überschreibt den Header mit der echten IP. Ein anderer Host muss das auch tun.
  const forwardedFor = (await headers()).get("x-forwarded-for") ?? "";
  const clientIp = forwardedFor.split(",", 1)[0]!.trim();

  const result = await login(
    { email, password, clientIp },
    { auth: await getAuth(), attempts: supabaseLoginAttempts },
  );
  if (result !== "ok") return { message: MESSAGES[result], email };
  // Immer die Startseite. Ein Ziel aus der URL könnte auf eine fremde Seite zeigen.
  redirect("/");
}
