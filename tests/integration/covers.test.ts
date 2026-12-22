import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { listNotebooks } from "@/modules/notebooks/application/manage-notebooks";
import { SupabaseOwnNotebooks } from "@/modules/notebooks/infrastructure/supabase-notebooks";
import {
  COVER,
  COVER_ATTEMPT_MS,
  MAX_COVER_ATTEMPTS,
} from "@/modules/sources/domain/cover";
import {
  SupabaseCoverRecords,
  SupabaseOwnCovers,
} from "@/modules/sources/infrastructure/supabase-covers";

const PERMISSION_DENIED = "42501";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0x00, 0x5c, 0x78, 0x0a]);

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY ?? "", options);
const records = new SupabaseCoverRecords(admin);

async function createUser() {
  const account = { email: `${randomUUID()}@example.com`, password: "geheim!" };
  const created = await admin.auth.admin.createUser({
    ...account,
    email_confirm: true,
  });
  const client = createClient(url, publicKey, options);
  await client.auth.signInWithPassword(account);
  return {
    id: created.data.user!.id,
    client,
    covers: new SupabaseOwnCovers(client),
  };
}

let me: Awaited<ReturnType<typeof createUser>>;
let other: Awaited<ReturnType<typeof createUser>>;
let notebookId: string;
let sourceId: string;

beforeAll(async () => {
  [me, other] = await Promise.all([createUser(), createUser()]);
});
afterAll(async () => {
  for (const user of [me, other]) await admin.auth.admin.deleteUser(user.id);
});
beforeEach(async () => {
  ({ notebookId, sourceId } = await addNotebook());
});

async function addNotebook(user = me) {
  const notebook = await user.client
    .from("notebooks")
    .insert({ title: "Miete" })
    .select("id")
    .single()
    .throwOnError();
  const source = await user.client
    .from("sources")
    .insert({ notebook_id: notebook.data.id, filename: "a.pdf", size_bytes: 1 })
    .select("id")
    .single()
    .throwOnError();
  return {
    notebookId: notebook.data.id as string,
    sourceId: source.data.id as string,
  };
}

const start = (id = sourceId) =>
  records.start(id, {
    maxAttempts: MAX_COVER_ATTEMPTS,
    abandonedBefore: new Date(Date.now() - COVER_ATTEMPT_MS),
  });

async function draw(id = sourceId) {
  expect(await start(id)).toBe(true);
  expect(await records.save(id, JPEG)).toBe(true);
}

const rows = async (id = sourceId) =>
  (await admin.from("covers").select().eq("source_id", id).throwOnError()).data;

it("speichert das Bild unverändert, von gleichzeitigen Versuchen zeichnet einer", async () => {
  const started = await Promise.all([start(), start(), start()]);
  expect(started.filter(Boolean)).toHaveLength(1);
  expect(await me.covers.read(sourceId)).toBeNull();
  expect((await me.covers.list()).has(sourceId)).toBe(false);

  expect(await records.save(sourceId, JPEG)).toBe(true);
  expect(await me.covers.read(sourceId)).toEqual(JPEG);
  expect((await me.covers.list()).has(sourceId)).toBe(true);
  // Danach bleibt es, wie es ist.
  expect(await start()).toBe(false);
  expect(await records.save(sourceId, new Uint8Array([1]))).toBe(false);
});

it("gibt nach drei Versuchen auf, mit einer Pause dazwischen", async () => {
  const wait = () =>
    admin
      .from("covers")
      .update({ started_at: new Date(Date.now() - 61_000).toISOString() })
      .eq("source_id", sourceId)
      .throwOnError();
  expect(await start()).toBe(true);
  expect(await start()).toBe(false);
  for (let attempt = 2; attempt <= MAX_COVER_ATTEMPTS; attempt++) {
    await wait();
    const started = await Promise.all([start(), start()]);
    expect(started.filter(Boolean)).toHaveLength(1);
  }
  await wait();
  expect(await start()).toBe(false);
});

it("sieht nur, wem die Datei gehört", async () => {
  await draw();
  expect(await other.covers.read(sourceId)).toBeNull();
  expect((await other.covers.list()).size).toBe(0);
  expect(await other.client.from("covers").select()).toMatchObject({
    error: null,
    data: [],
  });
  const anonymous = createClient(url, publicKey, options).from("covers");
  expect((await anonymous.select()).error?.code).toBe(PERMISSION_DENIED);
});

it("schreibt nur der Server, auch der Besitzer nicht", async () => {
  await start();
  const row = { image: "\\xffd8ff" };
  for (const client of [
    me.client,
    other.client,
    createClient(url, publicKey, options),
  ]) {
    const table = client.from("covers");
    const results = await Promise.all([
      table.insert({ source_id: sourceId, ...row }),
      table.update(row).eq("source_id", sourceId),
      table.delete().eq("source_id", sourceId),
    ]);
    expect(results.map(({ error }) => error?.code)).toEqual(
      results.map(() => PERMISSION_DENIED),
    );
  }
  expect(await me.covers.read(sourceId)).toBeNull();
});

it("verschwindet mit der Datei, und für eine gelöschte entsteht keins", async () => {
  await draw();
  await admin.from("sources").delete().eq("id", sourceId).throwOnError();
  expect(await rows()).toEqual([]);
  expect(await start()).toBe(false);
  expect(await records.save(sourceId, JPEG)).toBe(false);
});

it("verschwindet mit dem Notebook", async () => {
  await draw();
  await admin.from("notebooks").delete().eq("id", notebookId).throwOnError();
  expect(await rows()).toEqual([]);
});

it("verschwindet mit dem Nutzer", async () => {
  const leaving = await createUser();
  const { sourceId: theirs } = await addNotebook(leaving);
  await draw(theirs);
  await admin.auth.admin.deleteUser(leaving.id);
  expect(await rows(theirs)).toEqual([]);
});

it("nimmt höchstens so große Bilder, wie die App annimmt", async () => {
  await start();
  await expect(
    records.save(sourceId, new Uint8Array(COVER.maxBytes + 1)),
  ).rejects.toMatchObject({ code: "23514" });
  expect(await records.save(sourceId, new Uint8Array(COVER.maxBytes))).toBe(
    true,
  );
});

it.each([
  ["ein Nutzer bekommt höchstens die Hälfte", [601], "voll bei Nutzer 1"],
  [
    "für alle zusammen ist bei 1.200 Schluss",
    [600, 600, 1],
    "voll bei Nutzer 3",
  ],
])(
  "ist kein Platz mehr, entsteht kein weiteres: %s",
  async (_name, amounts, expected) => {
    // Der Fehler am Ende macht alles rückgängig. Tests, die zugleich laufen, sehen die volle Tabelle nie.
    const sql = `do $$
      declare
        uploader uuid;
        notebook uuid;
        amounts integer[] := '{${amounts.join()}}';
      begin
        alter table public.sources disable trigger sources_limit_uploads;
        delete from public.covers;
        for i in 1..array_length(amounts, 1) loop
          insert into auth.users (id) values (gen_random_uuid()) returning id into uploader;
          insert into public.notebooks (user_id, title) values (uploader, 'Voll') returning id into notebook;
          insert into public.sources (user_id, notebook_id, filename, size_bytes)
          select uploader, notebook, 'a.pdf', 1 from generate_series(1, amounts[i]);
          begin
            insert into public.covers (source_id) select id from public.sources where notebook_id = notebook;
          exception when others then
            raise exception 'voll bei Nutzer %: %', i, sqlerrm;
          end;
        end loop;
        raise exception 'keine Grenze';
      end $$`;
    const error = await promisify(execFile)(process.execPath, [
      "node_modules/supabase/dist/supabase.js",
      "db",
      "query",
      sql,
    ]).catch((reason: { stdout: string; stderr: string }) => reason);
    expect(error.stdout + error.stderr).toContain(`${expected}: covers_full`);
  },
  30_000,
);

it("die Übersicht kennt letzte Frage und Bild, auch bei mehreren Notebooks", async () => {
  await draw();
  const second = await addNotebook();
  const ask = (content: string, notebook = notebookId) =>
    me.client
      .from("messages")
      .insert({ notebook_id: notebook, role: "user", content })
      .throwOnError();
  await ask("Erste?");
  await ask("Zweite?");
  await admin
    .from("messages")
    .insert({
      notebook_id: notebookId,
      user_id: me.id,
      role: "assistant",
      kind: "no_match",
      content: "",
    })
    .throwOnError();
  await ask("Andere?", second.notebookId);
  await admin
    .from("sources")
    .update({ status: "ready", page_count: 1 })
    .in("id", [sourceId, second.sourceId])
    .throwOnError();

  const list = async (user = me) =>
    listNotebooks({
      own: new SupabaseOwnNotebooks(user.client),
      covers: user.covers,
    });
  const [latest, before] = await list();
  expect(latest).toMatchObject({
    id: second.notebookId,
    lastQuestion: "Andere?",
    covers: [{ sourceId: second.sourceId, image: "due" }],
  });
  expect(before).toMatchObject({
    id: notebookId,
    sourceCount: 1,
    lastQuestion: "Zweite?",
    covers: [{ sourceId, image: "ready" }],
  });
  expect(await list(other)).toEqual([]);
});

it("nach allen Versuchen ohne Bild gilt das Deckblatt als aufgegeben", async () => {
  await admin
    .from("covers")
    .insert({ source_id: sourceId, attempts: MAX_COVER_ATTEMPTS })
    .throwOnError();
  // Frühere Tests lassen eigene Zeilen zurück.
  expect(await me.covers.listGivenUp()).toContain(sourceId);
  expect(await other.covers.listGivenUp()).toEqual(new Set());
});
