import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

// Die Werte setzt scripts/check.sh aus der laufenden lokalen Supabase.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const secretKey = process.env.SUPABASE_SECRET_KEY ?? "";

const PERMISSION_DENIED = "42501"; // fehlendes Recht oder verletzte RLS-Policy
const FOREIGN_KEY_VIOLATION = "23503";
const CHECK_VIOLATION = "23514";

const TABLES = ["notebooks", "sources", "messages"] as const;

const pdf = (text = "Inhalt") =>
  new Blob([`%PDF-1.7\n${text}`], { type: "application/pdf" });

function connect(key: string) {
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// Umgeht RLS. Legt Nutzer an und prüft, was wirklich in der Datenbank steht.
const admin = connect(secretKey);

type User = { id: string; client: SupabaseClient };

async function createUser(): Promise<User> {
  const email = `${randomUUID()}@example.com`;
  const password = randomUUID();
  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (created.error) throw created.error;
  const client = connect(publicKey);
  const login = await client.auth.signInWithPassword({ email, password });
  if (login.error) throw login.error;
  return { id: created.data.user.id, client };
}

/** Legt eine Quelle an, die noch auf ihre Datei wartet. */
async function createSource({ client }: User, notebook_id: string) {
  const { data } = await client
    .from("sources")
    .insert({ notebook_id, filename: "bericht.pdf", size_bytes: 15 })
    .select()
    .single()
    .throwOnError();
  return data;
}

/** Wie in der App: Der Server stellt die signierte URL aus, der Browser lädt damit hoch. */
async function signUpload(path: string) {
  const { data, error } = await admin.storage
    .from("sources")
    .createSignedUploadUrl(path);
  if (error) throw error;
  return (file: Blob, options?: { upsert: boolean }) =>
    connect(publicKey)
      .storage.from("sources")
      .uploadToSignedUrl(path, data.token, file, options);
}

/** Legt mit der Session des Nutzers ein Notebook mit Quelle, PDF und Nachricht an. */
async function createNotebook(user: User) {
  const { client } = user;
  const notebook = await client
    .from("notebooks")
    .insert({ title: "Mein Notebook" })
    .select()
    .single()
    .throwOnError();
  const source = await createSource(user, notebook.data.id);
  const message = await client
    .from("messages")
    .insert({
      notebook_id: notebook.data.id,
      role: "user",
      content: "Was steht im Bericht?",
    })
    .select()
    .single()
    .throwOnError();
  const path: string = source.storage_path;
  const upload = await (await signUpload(path))(pdf());
  if (upload.error) throw upload.error;
  return {
    path,
    notebooks: notebook.data,
    sources: source,
    messages: message.data,
  };
}

async function readAsAdmin(table: string, id: string | number) {
  const { data } = await admin.from(table).select().eq("id", id).throwOnError();
  return data;
}

async function downloadAsAdmin(path: string) {
  const { data } = await admin.storage.from("sources").download(path);
  return data?.text();
}

let a: User;
let b: User;
let ofA: Awaited<ReturnType<typeof createNotebook>>;

beforeAll(async () => {
  [a, b] = await Promise.all([createUser(), createUser()]);
});

beforeEach(async () => {
  ofA = await createNotebook(a);
});

afterAll(async () => {
  for (const user of [a, b]) {
    if (!user) continue;
    const { data } = await admin
      .from("sources")
      .select("storage_path")
      .eq("user_id", user.id);
    const paths = (data ?? []).map((row) => row.storage_path);
    if (paths.length > 0) await admin.storage.from("sources").remove(paths);
    await admin.auth.admin.deleteUser(user.id);
  }
});

describe("eigene Daten", () => {
  it("lassen sich lesen, das Notebook umbenennen", async () => {
    for (const table of TABLES) {
      const { data } = await a.client
        .from(table)
        .select()
        .eq("id", ofA[table].id);
      expect(data).toEqual([ofA[table]]);
    }
    const { data } = await a.client
      .from("notebooks")
      .update({ title: "Neuer Titel" })
      .eq("id", ofA.notebooks.id)
      .select()
      .single()
      .throwOnError();
    expect(data.title).toBe("Neuer Titel");
    // Nicht „größer als“: Die Uhr der Docker-VM kann beim Abgleich zurückspringen.
    expect(data.updated_at).not.toBe(ofA.notebooks.updated_at);
  });

  it("verschwinden mit dem Notebook, das nur der Server löscht", async () => {
    for (const table of ["notebooks", "sources"] as const) {
      const own = a.client.from(table).delete().eq("id", ofA[table].id);
      expect((await own).error?.code).toBe(PERMISSION_DENIED);
    }
    await admin
      .from("notebooks")
      .delete()
      .eq("id", ofA.notebooks.id)
      .throwOnError();
    for (const table of TABLES) {
      expect(await readAsAdmin(table, ofA[table].id)).toEqual([]);
    }
  });

  it("Dateien lassen sich über eine signierte URL lesen, aber nicht löschen", async () => {
    const bucket = a.client.storage.from("sources");
    const download = await bucket.createSignedUrl(ofA.path, 60);
    const response = await fetch(download.data?.signedUrl ?? "");
    expect(await response.text()).toContain("Inhalt");

    expect((await bucket.remove([ofA.path])).data).toEqual([]);
    expect(await downloadAsAdmin(ofA.path)).toContain("Inhalt");
  });
});

describe("Nutzer B und die Tabellen von A", () => {
  it.each(TABLES)("%s: liest nichts", async (table) => {
    const byId = await b.client.from(table).select().eq("id", ofA[table].id);
    expect(byId).toMatchObject({ error: null, data: [] });
    const all = await b.client.from(table).select().eq("user_id", a.id);
    expect(all).toMatchObject({ error: null, data: [] });
  });

  it("ändert kein Notebook", async () => {
    const { data, error } = await b.client
      .from("notebooks")
      .update({ title: "Übernommen" })
      .eq("id", ofA.notebooks.id)
      .select();
    expect({ data, error }).toEqual({ data: [], error: null });
    expect(await readAsAdmin("notebooks", ofA.notebooks.id)).toEqual([
      ofA.notebooks,
    ]);
  });

  it.each([
    ["sources", { filename: "übernommen.pdf" }],
    ["messages", { content: "übernommen" }],
  ] as const)("%s: ändert nichts", async (table, change) => {
    const { error } = await b.client
      .from(table)
      .update(change)
      .eq("id", ofA[table].id);
    expect(error?.code).toBe(PERMISSION_DENIED);
    expect(await readAsAdmin(table, ofA[table].id)).toEqual([ofA[table]]);
  });

  it.each(TABLES)("%s: löscht nichts", async (table) => {
    await b.client.from(table).delete().eq("id", ofA[table].id);
    expect(await readAsAdmin(table, ofA[table].id)).toEqual([ofA[table]]);
  });

  it("legt nichts unter dem Namen von A an", async () => {
    const notebook_id = ofA.notebooks.id;
    const results = await Promise.all([
      b.client.from("notebooks").insert({ user_id: a.id, title: "Fremd" }),
      b.client
        .from("sources")
        .insert({ user_id: a.id, notebook_id, filename: "x", size_bytes: 1 }),
      b.client
        .from("messages")
        .insert({ user_id: a.id, notebook_id, role: "user", content: "x" }),
    ]);
    expect(results.map((result) => result.error?.code)).toEqual(
      TABLES.map(() => PERMISSION_DENIED),
    );
  });

  // Derselbe Fehler für fremde und erfundene IDs: B erfährt nicht, ob es das Notebook gibt.
  it.each([
    ["im Notebook von A", () => ofA.notebooks.id as string],
    ["in einem erfundenen Notebook", () => randomUUID()],
  ])("legt %s keine Quelle und keine Nachricht an", async (_case, id) => {
    const notebook_id = id();
    const source = await b.client
      .from("sources")
      .insert({ notebook_id, filename: "x.pdf", size_bytes: 1 });
    const message = await b.client
      .from("messages")
      .insert({ notebook_id, role: "user", content: "x" });
    expect(source.error?.code).toBe(FOREIGN_KEY_VIOLATION);
    expect(message.error?.code).toBe(FOREIGN_KEY_VIOLATION);
  });
});

describe("Felder, die nur der Server setzt", () => {
  it.each([
    ["notebooks", "file_search_store", "fileSearchStores/fremd"],
    ["sources", "status", "processing"],
    ["sources", "file_search_document", "documents/fremd"],
  ] as const)("%s.%s lässt sich nicht ändern", async (table, column, value) => {
    const { error } = await a.client
      .from(table)
      .update({ [column]: value })
      .eq("id", ofA[table].id);
    expect(error?.code).toBe(PERMISSION_DENIED);
    expect(await readAsAdmin(table, ofA[table].id)).toEqual([ofA[table]]);
  });

  it.each(TABLES)(
    "%s: user_id lässt sich nicht auf B setzen",
    async (table) => {
      const { error } = await a.client
        .from(table)
        .update({ user_id: b.id })
        .eq("id", ofA[table].id);
      expect(error?.code).toBe(PERMISSION_DENIED);
      expect(await readAsAdmin(table, ofA[table].id)).toEqual([ofA[table]]);
    },
  );

  it("lassen sich auch beim Anlegen nicht setzen", async () => {
    const notebook = await a.client
      .from("notebooks")
      .insert({ title: "x", file_search_store: "fileSearchStores/fremd" });
    const source = await a.client.from("sources").insert({
      notebook_id: ofA.notebooks.id,
      filename: "x.pdf",
      size_bytes: 1,
      status: "ready",
      page_count: 1,
      file_search_document: "documents/fremd",
    });
    expect(notebook.error?.code).toBe(PERMISSION_DENIED);
    expect(source.error?.code).toBe(PERMISSION_DENIED);
  });

  it.each([
    ["ohne Art", {}],
    ["mit Art", { kind: "answer" }],
    ["mit Zitaten", { kind: "answer", citations: [{ page: 1 }] }],
  ])("eine Antwort %s kann ein Nutzer nicht anlegen", async (_case, fields) => {
    const { error } = await a.client.from("messages").insert({
      notebook_id: ofA.notebooks.id,
      role: "assistant",
      content: "Erfunden",
      ...fields,
    });
    expect(error?.code).toBe(PERMISSION_DENIED);
    const { data } = await admin
      .from("messages")
      .select()
      .eq("notebook_id", ofA.notebooks.id)
      .throwOnError();
    expect(data).toEqual([ofA.messages]);
  });

  it("eine Antwort vom Server liest nur der Besitzer", async () => {
    const answer = await admin
      .from("messages")
      .insert({
        user_id: a.id,
        notebook_id: ofA.notebooks.id,
        role: "assistant",
        kind: "answer",
        content: "Im Bericht steht …",
        citations: [
          { source_id: ofA.sources.id, page: 1, quoted_text: "Inhalt" },
        ],
      })
      .select()
      .single()
      .throwOnError();
    const read = (user: User) =>
      user.client.from("messages").select().eq("id", answer.data.id);
    expect((await read(a)).data).toEqual([answer.data]);
    expect((await read(b)).data).toEqual([]);
  });

  it("eine Quelle wird nur mit Seitenzahl und Dokument bereit", async () => {
    const update = (values: object) =>
      admin.from("sources").update(values).eq("id", ofA.sources.id);
    const incomplete = await update({ status: "ready" });
    expect(incomplete.error?.code).toBe(CHECK_VIOLATION);
    const complete = await update({
      status: "ready",
      page_count: 3,
      file_search_document: "documents/bericht",
    });
    expect(complete.error).toBeNull();
  });
});

describe("ohne Anmeldung", () => {
  const anonymous = connect(publicKey);

  it.each(TABLES)("%s: kein Zugriff", async (table) => {
    const query = anonymous.from(table);
    const results = await Promise.all([
      query.select(),
      query.insert({ user_id: a.id }),
      query.update({ user_id: a.id }).eq("id", ofA[table].id),
      query.delete().eq("id", ofA[table].id),
    ]);
    expect(results.map((result) => result.error?.code)).toEqual(
      results.map(() => PERMISSION_DENIED),
    );
  });

  it("Storage: kein Zugriff", async () => {
    const bucket = anonymous.storage.from("sources");
    expect((await bucket.list(a.id)).data).toEqual([]);
    expect((await bucket.download(ofA.path)).error).not.toBeNull();
    expect(
      (await bucket.upload(`${a.id}/neu.pdf`, pdf())).error,
    ).not.toBeNull();
    expect((await bucket.remove([ofA.path])).data).toEqual([]);
    const publicUrl = bucket.getPublicUrl(ofA.path).data.publicUrl;
    expect((await fetch(publicUrl)).ok).toBe(false);
    expect(await downloadAsAdmin(ofA.path)).toContain("Inhalt");
  });
});

describe("Nutzer B und die Dateien von A", () => {
  it("sieht und liest nichts", async () => {
    const bucket = b.client.storage.from("sources");
    expect((await bucket.list(`${a.id}/${ofA.notebooks.id}`)).data).toEqual([]);
    expect((await bucket.download(ofA.path)).error).not.toBeNull();
    expect((await bucket.createSignedUrl(ofA.path, 60)).error).not.toBeNull();
  });

  it("überschreibt, verschiebt, kopiert und löscht nichts", async () => {
    const bucket = b.client.storage.from("sources");
    const own = `${b.id}/kopie.pdf`;
    const file = pdf("übernommen");
    const attempts = [
      await bucket.update(ofA.path, file),
      await bucket.upload(ofA.path, file, { upsert: true }),
      await bucket.move(ofA.path, own),
      await bucket.copy(ofA.path, own),
    ];
    for (const attempt of attempts) expect(attempt.error).not.toBeNull();
    expect((await bucket.remove([ofA.path])).data).toEqual([]);

    expect(await downloadAsAdmin(ofA.path)).toContain("Inhalt");
    expect(await downloadAsAdmin(own)).toBeUndefined();
  });

  it("lädt nichts zu einer wartenden Quelle von A hoch", async () => {
    const { storage_path } = await createSource(a, ofA.notebooks.id);
    const bucket = b.client.storage.from("sources");
    expect((await bucket.upload(storage_path, pdf())).error).not.toBeNull();
    expect(
      (await bucket.createSignedUploadUrl(storage_path)).error,
    ).not.toBeNull();
  });

  it.each([
    ["im Ordner von A", () => `${a.id}/${ofA.notebooks.id}/neu.pdf`],
    ["über ../ im Ordner von A", () => `${b.id}/../${a.id}/neu.pdf`],
    ["ohne Ordner", () => "neu.pdf"],
    ["mit der eigenen ID als Dateiname", () => b.id],
    ["mit der eigenen ID erst im zweiten Ordner", () => `x/${b.id}/neu.pdf`],
  ])("legt %s nichts ab", async (_case, path) => {
    const bucket = b.client.storage.from("sources");
    expect((await bucket.upload(path(), pdf())).error).not.toBeNull();
    expect((await bucket.createSignedUploadUrl(path())).error).not.toBeNull();
  });
});

describe("Bucket sources", () => {
  it("lässt Nutzer weder direkt hochladen noch selbst eine Upload-URL ausstellen", async () => {
    const bucket = a.client.storage.from("sources");
    const { storage_path } = await createSource(a, ofA.notebooks.id);
    for (const attempt of [
      await bucket.upload(storage_path, pdf()),
      await bucket.createSignedUploadUrl(storage_path),
      await bucket.createSignedUploadUrl(storage_path, { upsert: true }),
    ]) {
      expect(attempt.error).not.toBeNull();
    }
  });

  // Die signierte URL gilt zwei Stunden. Nützen darf sie nur, solange die Quelle auf ihre Datei wartet.
  it.each([
    ["während der Prüfung", { status: "processing" }],
    [
      "wenn sie bereit ist",
      { status: "ready", page_count: 1, file_search_document: "documents/x" },
    ],
    ["nach einem Fehler", { status: "failed", error_code: "not_pdf" }],
    ["nach dem Löschen", null],
  ])("nimmt %s keine Datei mehr an", async (_case, values) => {
    const { id, storage_path } = await createSource(a, ofA.notebooks.id);
    const upload = await signUpload(storage_path);
    expect((await upload(pdf())).error).toBeNull();

    const row = admin.from("sources");
    await (values ? row.update(values) : row.delete())
      .eq("id", id)
      .throwOnError();
    const overwrite = await upload(pdf("Tausch"), { upsert: true });
    expect(overwrite.error).not.toBeNull();
    expect(await downloadAsAdmin(storage_path)).toContain("Inhalt");

    // Auch wenn der Platz wieder frei ist.
    await admin.storage.from("sources").remove([storage_path]);
    expect((await upload(pdf("Tausch"))).error).not.toBeNull();
    expect(await downloadAsAdmin(storage_path)).toBeUndefined();
  });

  it("nimmt keine Datei an, die größer ist als angekündigt", async () => {
    const { storage_path } = await createSource(a, ofA.notebooks.id);
    const upload = await signUpload(storage_path);
    expect((await upload(pdf("Inhalt!"))).error).not.toBeNull();
    expect(await downloadAsAdmin(storage_path)).toBeUndefined();
    expect((await upload(pdf("Inhalt"))).error).toBeNull();
  });

  it("nimmt sie auch nicht als fortsetzbaren Upload an", async () => {
    const { storage_path } = await createSource(a, ofA.notebooks.id);
    const { data } = await admin.storage
      .from("sources")
      .createSignedUploadUrl(storage_path);
    const metadata = Object.entries({
      bucketName: "sources",
      objectName: storage_path,
      contentType: "application/pdf",
    }).map(([key, value]) => `${key} ${btoa(value)}`);
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/upload/resumable/sign`,
      {
        method: "POST",
        headers: {
          "tus-resumable": "1.0.0",
          "upload-length": "1000",
          "upload-metadata": metadata.join(","),
          "x-signature": data!.token,
          "content-type": "application/offset+octet-stream",
        },
        body: "x".repeat(1000),
      },
    );
    expect(response.status).toBe(403);
    expect(await response.text()).toContain("nicht erwartet");
    expect(await downloadAsAdmin(storage_path)).toBeUndefined();
  });

  it("nimmt nur PDFs an", async () => {
    const { storage_path } = await createSource(a, ofA.notebooks.id);
    const upload = await signUpload(storage_path);
    const { error } = await upload(
      new Blob(["<script>"], { type: "text/html" }),
    );
    expect(error?.message).toContain("mime type");
  });

  it("lässt eigene Dateien weder überschreiben noch in den Ordner von B verschieben", async () => {
    const bucket = a.client.storage.from("sources");
    const overwrite = await bucket.upload(ofA.path, pdf("neu"), {
      upsert: true,
    });
    const move = await bucket.move(ofA.path, `${b.id}/geschenk.pdf`);
    const copy = await bucket.copy(ofA.path, `${b.id}/geschenk.pdf`);
    for (const attempt of [overwrite, move, copy]) {
      expect(attempt.error).not.toBeNull();
    }
    expect(await downloadAsAdmin(ofA.path)).toContain("Inhalt");
  });
});
