import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { renameNotebook } from "@/modules/notebooks/application/manage-notebooks";
import { DEFAULT_TITLE } from "@/modules/notebooks/domain/title";
import { SupabaseNotebookNames } from "@/modules/notebooks/infrastructure/supabase-notebook-names";
import { SupabaseOwnNotebooks } from "@/modules/notebooks/infrastructure/supabase-notebooks";
import { summaryCutoffs } from "@/modules/sources/domain/summary";
import {
  SupabaseOwnSummaries,
  SupabaseSummaryRecords,
} from "@/modules/sources/infrastructure/supabase-summaries";

const PERMISSION_DENIED = "42501";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY ?? "", options);
const records = new SupabaseSummaryRecords(admin);
const names = new SupabaseNotebookNames(admin);

async function createUser() {
  const account = { email: `${randomUUID()}@example.com`, password: "geheim!" };
  const created = await admin.auth.admin.createUser({
    ...account,
    email_confirm: true,
  });
  const client = createClient(url, publicKey, options);
  await client.auth.signInWithPassword(account);
  return { id: created.data.user!.id, client };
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
  const notebook = await me.client
    .from("notebooks")
    .insert({ title: DEFAULT_TITLE })
    .select("id")
    .single()
    .throwOnError();
  notebookId = notebook.data.id;
  const source = await me.client
    .from("sources")
    .insert({ notebook_id: notebookId, filename: "a.pdf", size_bytes: 1 })
    .select("id")
    .single()
    .throwOnError();
  sourceId = source.data.id;
});

const start = (id = sourceId) => records.start(id, summaryCutoffs(new Date()));
const list = (user = me) =>
  new SupabaseOwnSummaries(user.client).list(notebookId);
const SUMMARY = {
  text: "Ein Mietvertrag.",
  topic: "Miete",
  title: "Wohnung",
};

describe("Zusammenfassungen", () => {
  it("gibt es einmal pro Datei, auch bei gleichzeitigen Versuchen", async () => {
    const started = await Promise.all([start(), start(), start()]);
    expect(started.filter(Boolean)).toHaveLength(1);
    await records.finish(sourceId, SUMMARY);
    expect((await list()).get(sourceId)?.state).toEqual({
      status: "ready",
      text: SUMMARY.text,
      topic: SUMMARY.topic,
    });
    expect(await records.findTitle(sourceId)).toBe("Wohnung");
    expect(await start()).toBe(false);
    // Ein zu später Lauf ändert nichts mehr.
    await records.finish(sourceId, null);
    expect((await list()).get(sourceId)?.state.status).toBe("ready");
  });

  it("ein neuer Versuch geht erst nach einer Weile, und auch dann nur einmal", async () => {
    await start();
    await records.finish(sourceId, null);
    expect(await start()).toBe(false);
    await admin
      .from("summaries")
      .update({ started_at: new Date(Date.now() - 11 * 60_000).toISOString() })
      .eq("source_id", sourceId)
      .throwOnError();
    const started = await Promise.all([start(), start()]);
    expect(started.filter(Boolean)).toHaveLength(1);
  });

  it("verschwinden mit der Datei, und für eine gelöschte entsteht keine", async () => {
    await start();
    await records.finish(sourceId, SUMMARY);
    await admin.from("sources").delete().eq("id", sourceId).throwOnError();
    const { data } = await admin
      .from("summaries")
      .select()
      .eq("source_id", sourceId)
      .throwOnError();
    expect(data).toEqual([]);
    expect(await start()).toBe(false);
  });

  it("sieht nur, wem die Datei gehört", async () => {
    await start();
    await records.finish(sourceId, SUMMARY);
    expect((await list(other)).size).toBe(0);
    const direct = await other.client.from("summaries").select();
    expect(direct).toMatchObject({ error: null, data: [] });
  });

  it("schreibt nur der Server, auch der Besitzer nicht", async () => {
    await start();
    const row = { content: "Untergeschoben", topic: "x", status: "ready" };
    for (const client of [
      me.client,
      other.client,
      createClient(url, publicKey, options),
    ]) {
      const table = client.from("summaries");
      const results = await Promise.all([
        table.insert({ source_id: sourceId, ...row }),
        table.update(row).eq("source_id", sourceId),
        table.delete().eq("source_id", sourceId),
      ]);
      expect(results.map(({ error }) => error?.code)).toEqual(
        results.map(() => PERMISSION_DENIED),
      );
    }
    const anonymous = createClient(url, publicKey, options).from("summaries");
    expect((await anonymous.select()).error?.code).toBe(PERMISSION_DENIED);
    expect((await list()).get(sourceId)?.state.status).toBe("running");
  });
});

describe("Automatischer Titel", () => {
  const own = () => new SupabaseOwnNotebooks(me.client);
  const title = async () => (await own().find(notebookId))?.title;

  it("kommt genau einmal, spätere Dateien ändern ihn nicht", async () => {
    await names.nameOnce(notebookId, "Mietvertrag");
    await names.nameOnce(notebookId, "Hausordnung");
    expect(await title()).toBe("Mietvertrag");
    // Umbenennen geht wie bisher.
    await renameNotebook(notebookId, "Meine Wohnung", own());
    expect(await title()).toBe("Meine Wohnung");
  });

  it("überschreibt nie einen Namen, den jemand vergeben hat, auch nicht den vom Anfang", async () => {
    await renameNotebook(notebookId, "Meine Wohnung", own());
    await names.nameOnce(notebookId, "Mietvertrag");
    expect(await title()).toBe("Meine Wohnung");
    await renameNotebook(notebookId, DEFAULT_TITLE, own());
    await names.nameOnce(notebookId, "Mietvertrag");
    expect(await title()).toBe(DEFAULT_TITLE);
  });

  it("ob es schon einen Namen hatte, kann niemand selbst eintragen", async () => {
    const { error } = await me.client
      .from("notebooks")
      .update({ named: false })
      .eq("id", notebookId);
    expect(error?.code).toBe(PERMISSION_DENIED);
  });
});
