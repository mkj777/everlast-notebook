import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import {
  embedFile,
  findPassages,
} from "@/modules/retrieval/application/find-passages";
import { FakeEmbedder } from "@/modules/retrieval/infrastructure/fake-embedder";
import { MemoryPassages } from "@/modules/retrieval/infrastructure/memory-passages";
import {
  SupabaseOwnPassages,
  SupabasePassageRecords,
} from "@/modules/retrieval/infrastructure/supabase-passages";

const PERMISSION_DENIED = "42501";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY ?? "", options);
const passageRecords = new SupabasePassageRecords(admin);
const embedder = new FakeEmbedder();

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
    passages: new SupabaseOwnPassages(client),
  };
}

let me: Awaited<ReturnType<typeof createUser>>;
let other: Awaited<ReturnType<typeof createUser>>;
let notebookId: string;

beforeAll(async () => {
  [me, other] = await Promise.all([createUser(), createUser()]);
});
afterAll(async () => {
  for (const user of [me, other]) await admin.auth.admin.deleteUser(user.id);
});
beforeEach(async () => {
  const { data } = await me.client
    .from("notebooks")
    .insert({ title: "Suche" })
    .select("id")
    .single()
    .throwOnError();
  notebookId = data.id;
});

async function addSource(...pages: string[]): Promise<string> {
  const { data } = await me.client
    .from("sources")
    .insert({ notebook_id: notebookId, filename: "a.pdf", size_bytes: 1 })
    .select("id")
    .single()
    .throwOnError();
  if (pages.length > 0)
    await passageRecords.save(data.id, await embed(...pages));
  return data.id;
}

const embed = (...pages: string[]) =>
  embedFile({ filename: "a.pdf" }, pages, embedder);
const count = async (sourceId: string) =>
  (
    await admin
      .from("passages")
      .select("*", { count: "exact", head: true })
      .eq("source_id", sourceId)
      .throwOnError()
  ).count;

it("findet dasselbe wie die Suche, mit der gemessen wurde", async () => {
  /** Die letzte Zahl im Text ist ein Winkel. Je näher zwei Zahlen, desto ähnlicher die Vektoren. */
  const embedQuestions = async (texts: string[]) =>
    texts.map((text) => {
      const angle = Number(/[\d.]+$/.exec(text)) / 500;
      return [Math.cos(angle), Math.sin(angle), ...Array(766).fill(0)];
    });
  const clock = {
    embedQuestions,
    embedPassages: (_filename: string, texts: string[]) =>
      embedQuestions(texts),
  };
  // Mehr Abschnitte, als auf einmal gespeichert und gefunden werden, in gemischter Reihenfolge.
  const pages = Array.from(
    { length: 420 },
    (_, page) => `${"Text ".repeat(150)}${(page * 37) % 420}`,
  );
  const files = [
    { id: await addSource(), filename: "handbuch.pdf", pages },
    { id: await addSource(), filename: "miete.pdf", pages: ["Kaution 1000"] },
  ];
  const memory = new MemoryPassages();
  for (const file of files) {
    const passages = await embedFile(file, file.pages, clock);
    await passageRecords.save(file.id, passages);
    await memory.save(file.id, passages);
  }
  const search = (passages: MemoryPassages | SupabaseOwnPassages) =>
    findPassages(
      { files, questions: ["Ventil 0", "Pumpe 300.3"] },
      {
        embedder: clock,
        passages,
        passageRecords,
        readPages: () => Promise.reject(new Error("Nichts fehlt")),
      },
    );

  const [found, expected] = await Promise.all([
    search(me.passages),
    search(memory),
  ]);
  const withoutDistance = (list: typeof found) =>
    list.map((passage) => ({ ...passage, distance: 0 }));
  expect(withoutDistance(found)).toEqual(withoutDistance(expected));
  // Beide Fragen zählen, und auch die unpassende Datei ist dabei.
  const numbers = found.map(({ text }) => Number(/\d+$/.exec(text)));
  expect(numbers).toEqual(expect.arrayContaining([0, 1, 300, 301, 1000]));
});

it("ein anderer Nutzer findet nichts, auch wenn er die IDs kennt", async () => {
  const id = await addSource("Das Codewort lautet Seepferdchen.");
  const [question] = await embedder.embedQuestions(["Codewort"]);
  expect(await me.passages.indexed([id])).toEqual(new Set([id]));
  expect(await me.passages.search([id], [question!])).toHaveLength(1);

  expect(await other.passages.indexed([id])).toEqual(new Set());
  expect(await other.passages.search([id], [question!])).toEqual([]);
  expect((await other.client.from("passages").select()).data).toEqual([]);
});

it("ohne Anmeldung gibt es gar keinen Zugriff", async () => {
  const anonymous = createClient(url, publicKey, options);
  const results = [
    await anonymous.from("passages").select(),
    await anonymous.rpc("search_passages", { in_sources: [], questions: [] }),
  ];
  expect(results.map(({ error }) => error?.code)).toEqual([
    PERMISSION_DENIED,
    PERMISSION_DENIED,
  ]);
});

it("auch der Besitzer kann Abschnitte nur lesen", async () => {
  const id = await addSource("Echter Text.");
  const table = me.client.from("passages");
  const [first] = await embed("Erfunden");
  const results = [
    await table.insert({
      source_id: id,
      position: 1,
      page: 1,
      content: "Erfunden",
      embedding: JSON.stringify(first!.embedding),
    }),
    await table.update({ content: "Erfunden" }).eq("source_id", id),
    await table.delete().eq("source_id", id),
  ];
  expect(results.map(({ error }) => error?.code)).toEqual(
    results.map(() => PERMISSION_DENIED),
  );
  expect(await count(id)).toBe(1);
});

it("mit der Datei verschwinden alle ihre Abschnitte, und es kommen keine nach", async () => {
  const id = await addSource("Eins.", "Zwei.");
  expect(await count(id)).toBe(2);
  await admin.from("sources").delete().eq("id", id).throwOnError();
  expect(await count(id)).toBe(0);
  // Die Verarbeitung lief noch, als der Nutzer die Datei löschte.
  await passageRecords.save(id, await embed("Eins.", "Zwei."));
  expect(await count(id)).toBe(0);
});

it("bricht das Speichern ab, gilt die Datei nicht als durchsuchbar, und der nächste Versuch ergänzt", async () => {
  const id = await addSource();
  const pages = Array.from({ length: 250 }, (_, page) => `Seite ${page}.`);
  const passages = await embed(...pages);
  // Das zweite Paket scheitert, denn eine Seite 0 gibt es nicht.
  await expect(
    passageRecords.save(id, passages.with(3, { ...passages[3]!, page: 0 })),
  ).rejects.toThrow();
  expect(await count(id)).toBe(200);
  expect(await me.passages.indexed([id])).toEqual(new Set());

  await Promise.all([
    passageRecords.save(id, passages),
    passageRecords.save(id, passages),
  ]);
  expect(await count(id)).toBe(250);
  expect(await me.passages.indexed([id])).toEqual(new Set([id]));
});

it("passt eine Datei nicht mehr ganz hinein, bleibt nichts von ihr liegen", async () => {
  const id = await addSource();
  let inserts = 0;
  const nearlyFull = createClient(url, process.env.SUPABASE_SECRET_KEY ?? "", {
    ...options,
    global: {
      fetch: async (input, init) =>
        init?.method === "POST" && ++inserts === 2
          ? Response.json({ message: "passages_full" }, { status: 400 })
          : fetch(input, init),
    },
  });
  const pages = Array.from({ length: 250 }, (_, page) => `Seite ${page}.`);
  await expect(
    new SupabasePassageRecords(nearlyFull).save(id, await embed(...pages)),
  ).rejects.toMatchObject({ failure: "full" });
  expect(inserts).toBe(2);
  expect(await count(id)).toBe(0);
});

it("sagt vorher, ob noch Platz ist", async () => {
  const id = await addSource("Ein Abschnitt.");
  await expect(passageRecords.hasRoom(id, 1)).resolves.toBe(true);
  await expect(passageRecords.hasRoom(id, 65_000)).resolves.toBe(false);
});

it.each([
  ["ein Nutzer bekommt höchstens die Hälfte", [65_001], "voll bei Nutzer 1"],
  [
    "ist die Datenbank fast voll, nimmt sie von niemandem mehr etwas an",
    [65_000, 65_000, 1],
    "voll bei Nutzer 3",
  ],
])(
  "%s",
  async (_name, amounts, expected) => {
    // Der Fehler am Ende macht alles rückgängig. Tests, die zugleich laufen, sehen die volle Tabelle nie.
    const sql = `do $$
      declare
        uploader uuid;
        notebook uuid;
        source uuid;
        amounts integer[] := '{${amounts.join()}}';
      begin
        alter table public.passages alter column embedding drop not null;
        delete from public.passages;
        for i in 1..array_length(amounts, 1) loop
          insert into auth.users (id) values (gen_random_uuid()) returning id into uploader;
          insert into public.notebooks (user_id, title) values (uploader, 'Voll') returning id into notebook;
          insert into public.sources (user_id, notebook_id, filename, size_bytes)
          values (uploader, notebook, 'a.pdf', 1) returning id into source;
          begin
            insert into public.passages (source_id, position, page, content)
            select source, n, 1, 'x' from generate_series(1, amounts[i]) as n;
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
    expect(error.stdout + error.stderr).toContain(`${expected}: passages_full`);
  },
  30_000,
);
