import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { Page } from "@playwright/test";
import { submitLogin, test as base } from "./test";

export const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  process.env.SUPABASE_SECRET_KEY ?? "",
  { auth: { persistSession: false, autoRefreshToken: false } },
);

/** Ein Nutzer nur für diesen Test. Der gemeinsame Testnutzer käme sonst an die Grenzen für Uploads. */
async function createUser() {
  const account = { email: `${randomUUID()}@example.com`, password: "geheim!" };
  const { data, error } = await admin.auth.admin.createUser({
    ...account,
    email_confirm: true,
  });
  if (error) throw error;
  return { ...account, id: data.user.id };
}

export async function createNotebook(userId: string, title = "Verträge") {
  const { data } = await admin
    .from("notebooks")
    .insert({ user_id: userId, title })
    .select()
    .single()
    .throwOnError();
  return data.id as string;
}

type User = Awaited<ReturnType<typeof createUser>>;

/** Angemeldet, mit einem eigenen leeren Notebook. */
export const test = base.extend<{ user: User; notebookId: string }>({
  user: async ({ page }, provide) => {
    const user = await createUser();
    await page.goto("/login");
    await submitLogin(page, user);
    await page.waitForURL("/");
    await provide(user);
    const { data } = await admin
      .from("sources")
      .select("storage_path")
      .eq("user_id", user.id);
    const paths = (data ?? []).map((row) => row.storage_path);
    if (paths.length > 0) await admin.storage.from("sources").remove(paths);
    await admin.auth.admin.deleteUser(user.id);
  },
  notebookId: async ({ user }, provide) => {
    await provide(await createNotebook(user.id));
  },
});

export const fixture = (name: string) => `tests/fixtures/upload/${name}`;

export type { Page };
