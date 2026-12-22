import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";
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
  notebookId = await createNotebook();
});

async function createNotebook(): Promise<string> {
  const { data } = await client
    .from("notebooks")
    .insert({ title: "Grenzen" })
    .select()
    .single()
    .throwOnError();
  return data.id;
}

afterEach(async () => {
  await admin.auth.admin.deleteUser(userId);
});

const add = (sizes: number[], notebook = notebookId) =>
  client.from("sources").insert(
    sizes.map((size_bytes) => ({
      notebook_id: notebook,
      filename: "bericht.pdf",
      size_bytes,
    })),
  );

it("ein Notebook fasst 30 Dateien, auch mit gleichzeitigen Uploads nicht mehr", async () => {
  expect((await add(Array(28).fill(1))).error).toBeNull();
  const results = await Promise.all(Array.from({ length: 5 }, () => add([1])));
  expect(results.flatMap(({ error }) => error?.message ?? [])).toEqual(
    Array(3).fill("notebook_full"),
  );

  // Eine entfernte Datei macht Platz, ein anderes Notebook hat seinen eigenen.
  const { data } = await admin
    .from("sources")
    .select("id")
    .eq("notebook_id", notebookId)
    .limit(1)
    .single()
    .throwOnError();
  await admin.from("sources").delete().eq("id", data.id).throwOnError();
  expect((await add([1])).error).toBeNull();
  const other = await createNotebook();
  expect((await add([1], other)).error).toBeNull();
});

it("ein Nutzer darf 300 MB belegen, auch mit gleichzeitigen Uploads nicht mehr", async () => {
  const results = await Promise.all(
    Array.from({ length: 17 }, () => add([20 * MB])),
  );
  const errors = results.flatMap(({ error }) => error?.message ?? []);
  expect(errors).toEqual(["user_storage_full", "user_storage_full"]);
});

it("Löschen schafft Platz, setzt aber die 100 Uploads pro Stunde nicht zurück", async () => {
  for (const count of [30, 30, 30, 9])
    expect(
      (await add(Array(count).fill(3 * MB), await createNotebook())).error,
    ).toBeNull();
  expect((await add([4 * MB])).error?.message).toBe("user_storage_full");
  await admin.from("sources").delete().eq("user_id", userId).throwOnError();

  expect((await add([4 * MB])).error).toBeNull();
  expect((await add([1])).error?.message).toBe("too_many_uploads");
});

it("alle Nutzer zusammen dürfen 800 MB belegen", async () => {
  // Der Fehler am Ende macht alles rückgängig. Tests, die zugleich laufen, sehen den vollen Speicher nie.
  const sql = `do $$
    declare
      uploader uuid;
      notebook uuid;
    begin
      for i in 1..5 loop
        insert into auth.users (id) values (gen_random_uuid()) returning id into uploader;
        insert into public.notebooks (user_id, title) values (uploader, 'Voll') returning id into notebook;
        for j in 1..10 loop
          begin
            insert into public.sources (user_id, notebook_id, filename, size_bytes)
            values (uploader, notebook, 'bericht.pdf', 20 * 1024 * 1024);
          exception when others then
            raise exception '% bei % MB', sqlerrm,
              (select ceil(sum(size_bytes) / 1024 / 1024) from public.sources);
          end;
        end loop;
      end loop;
      raise exception 'keine Grenze';
    end $$`;
  const cli = "node_modules/supabase/dist/supabase.js";
  const error = await promisify(execFile)(process.execPath, [
    cli,
    "db",
    "query",
    sql,
  ]).catch((reason: { stdout: string; stderr: string }) => reason);
  const [, used] =
    /app_storage_full bei (\d+) MB/.exec(error.stdout + error.stderr) ?? [];
  // Die nächsten 20 MB hätten nicht mehr gepasst.
  expect(Number(used)).toBeGreaterThan(780);
  expect(Number(used)).toBeLessThanOrEqual(800);
}, 30_000);

it("den Zähler sieht und ändert kein Nutzer", async () => {
  const table = client.from("upload_attempts");
  expect((await table.select()).error?.code).toBe("42501");
  expect((await table.delete().eq("user_id", userId)).error?.code).toBe(
    "42501",
  );
});
