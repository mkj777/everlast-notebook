import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { supabaseLoginAttempts } from "@/modules/identity/infrastructure/supabase-login-attempts";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const secretKey = process.env.SUPABASE_SECRET_KEY ?? "";

const options = { auth: { persistSession: false, autoRefreshToken: false } };
const anyone = createClient(url, publicKey, options);
const admin = createClient(url, secretKey, options);

/** Zufälliges /64-Netz aus dem Bereich für Dokumentation. */
const randomNetwork = () =>
  `2001:db8:${randomBytes(2).toString("hex")}:${randomBytes(2).toString("hex")}`;

describe("Registrierung", () => {
  // Läuft Supabase noch mit einer älteren supabase/config.jsonc, hilft: supabase stop && supabase start
  it("ist auch über die Auth-API abgeschaltet", async () => {
    const email = `${randomBytes(8).toString("hex")}@example.com`;
    const signUp = await anyone.auth.signUp({ email, password: "geheim-1234" });
    expect(signUp.error?.code).toBe("signup_disabled");

    const magicLink = await anyone.auth.signInWithOtp({ email });
    expect(magicLink.error).not.toBeNull();
    const anonymous = await anyone.auth.signInAnonymously();
    expect(anonymous.error).not.toBeNull();
  });
});

describe("Zähler für Loginversuche", () => {
  it("erlaubt zehn Versuche pro Netz, auch wenn sie gleichzeitig kommen", async () => {
    const network = randomNetwork();
    const results = await Promise.all(
      Array.from({ length: 15 }, (_, i) =>
        supabaseLoginAttempts.count(`${network}::${i + 1}`),
      ),
    );
    expect(results.filter(Boolean)).toHaveLength(10);
    await expect(
      supabaseLoginAttempts.count(`${randomNetwork()}::1`),
    ).resolves.toBe(true);
  });

  it("vergisst Versuche nach fünf Minuten", async () => {
    const network = `${randomNetwork()}::`;
    const sixMinutesAgo = new Date(Date.now() - 6 * 60_000).toISOString();
    await admin
      .from("login_attempts")
      .insert({ network, attempts: 99, window_start: sixMinutesAgo })
      .throwOnError();
    await expect(supabaseLoginAttempts.count(`${network}1`)).resolves.toBe(
      true,
    );
  });

  it("ist nur für den Server erreichbar", async () => {
    const call = await anyone.rpc("count_login_attempt", {
      client_ip: "192.0.2.1",
    });
    expect(call.error?.code).toBe("42501");
    const read = await anyone.from("login_attempts").select();
    expect(read.error?.code).toBe("42501");
  });
});
