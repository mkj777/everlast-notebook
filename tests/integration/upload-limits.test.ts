import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, expect, it } from "vitest";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY ?? "", options);
const MB = 1024 * 1024;

let userId: string;
let client: typeof admin;
let notebookId: string;

beforeEach(async () => {
  const account = { email: `${randomUUID()}@example.com`, password: "geheim!" };
  const created = await admin.auth.admin.createUser({
    ...account,
    email_confirm: true,
  });
  userId = created.data.user!.id;
  client = createClient(
    url,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
    options,
  );
  await client.auth.signInWithPassword(account);
  const { data } = await client
    .from("notebooks")
    .insert({ title: "Grenzen" })
    .select()
    .single()
    .throwOnError();
  notebookId = data.id;
});

afterEach(async () => {
  await admin.auth.admin.deleteUser(userId);
});

const add = (sizes: number[]) =>
  client.from("sources").insert(
    sizes.map((size_bytes) => ({
      notebook_id: notebookId,
      filename: "bericht.pdf",
      size_bytes,
    })),
  );

it("ein Nutzer darf 100 MB belegen, auch mit gleichzeitigen Uploads nicht mehr", async () => {
  const results = await Promise.all(
    Array.from({ length: 7 }, () => add([20 * MB])),
  );
  const errors = results.flatMap(({ error }) => error?.message ?? []);
  expect(errors).toEqual(["user_storage_full", "user_storage_full"]);
});

it("Löschen schafft Platz, setzt aber die 100 Uploads pro Stunde nicht zurück", async () => {
  expect((await add(Array.from({ length: 99 }, () => MB))).error).toBeNull();
  expect((await add([2 * MB])).error?.message).toBe("user_storage_full");
  await admin
    .from("sources")
    .delete()
    .eq("notebook_id", notebookId)
    .throwOnError();

  expect((await add([2 * MB])).error).toBeNull();
  expect((await add([1])).error?.message).toBe("too_many_uploads");
});

it("den Zähler sieht und ändert kein Nutzer", async () => {
  const table = client.from("upload_attempts");
  expect((await table.select()).error?.code).toBe("42501");
  expect((await table.delete().eq("user_id", userId)).error?.code).toBe(
    "42501",
  );
});
