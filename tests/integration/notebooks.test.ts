import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { expect, it } from "vitest";
import { SupabaseNotebookRecords } from "@/modules/notebooks/infrastructure/supabase-notebooks";

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  process.env.SUPABASE_SECRET_KEY ?? "",
  { auth: { persistSession: false, autoRefreshToken: false } },
);

it("Löschen gibt zurück, welche Dateien und welcher Store noch dazugehörten", async () => {
  const created = await admin.auth.admin.createUser({
    email: `${randomUUID()}@example.com`,
    email_confirm: true,
  });
  const user_id = created.data.user!.id;
  const store = `fileSearchStores/${randomUUID()}`;
  const { data: notebook } = await admin
    .from("notebooks")
    .insert({ user_id, title: "Weg", file_search_store: store })
    .select("id")
    .single()
    .throwOnError();
  const { data: source } = await admin
    .from("sources")
    .insert({
      user_id,
      notebook_id: notebook.id,
      filename: "a.pdf",
      size_bytes: 1,
    })
    .select("storage_path")
    .single()
    .throwOnError();

  const records = new SupabaseNotebookRecords(admin);
  expect(await records.remove(notebook.id)).toEqual({
    paths: [source.storage_path],
    store,
  });
  expect(await records.remove(notebook.id)).toEqual({ paths: [], store: null });
  await admin.auth.admin.deleteUser(user_id);
});
