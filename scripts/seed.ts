import { createClient } from "@supabase/supabase-js";

/**
 * Testnutzer nur für die lokale Supabase. Das Repo ist öffentlich, also kennt jeder dieses Passwort.
 * Für ein Deployment darf es nie gelten. Dort legt der Betreiber Konten mit eigenem Passwort an.
 */
export const TEST_USER = {
  email: "test@example.com",
  password: "nur-lokal-nie-im-deployment",
};

export async function seed() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname))
    throw new Error(`Der Testnutzer ist nur für lokal, nicht für ${url}`);

  const admin = createClient(url, process.env.SUPABASE_SECRET_KEY ?? "");
  const { error } = await admin.auth.admin.createUser({
    ...TEST_USER,
    email_confirm: true,
  });
  if (error && error.code !== "email_exists") throw error;
}

if (import.meta.main) {
  await seed();
  console.log(`Testnutzer: ${TEST_USER.email} / ${TEST_USER.password}`);
}
