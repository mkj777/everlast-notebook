import { openAsBlob } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotebookIndex } from "@/modules/retrieval/application/notebook-index";
import { SearchIndexError } from "@/modules/retrieval/application/search-index";
import { FakeSearchIndex } from "@/modules/retrieval/infrastructure/fake-search-index";
import { abortUpload } from "./abort-upload";
import { listSources } from "./list-sources";
import type { StoredSummary } from "../domain/summary";
import { FakeSummaryModel } from "../infrastructure/fake-summary-model";
import type {
  OwnSources,
  OwnSummaries,
  SourceRecords,
  StoredSource,
  SummaryRecords,
} from "./ports";
import { openFile } from "./open-file";
import { processSource, startProcessing } from "./process-source";
import { removeNotebookContents, removeSource } from "./remove-sources";
import { requestUpload } from "./request-upload";
import { catchUpSummary, startSummary } from "./summarize-source";

const MINE = "mein-notebook";
const FOREIGN = "fremdes-notebook";
const TEXT = "Mietvertrag\nDie Kaution beträgt drei Monatsmieten.";

/** Datenbank und Storage im Arbeitsspeicher. */
function world() {
  const rows = new Map<string, StoredSource>();
  const blobs = new Map<string, Blob>();
  const stores = new Map<string, string>();
  const visible = (row?: StoredSource) =>
    row?.notebookId === MINE ? { ...row } : null;

  const own: OwnSources = {
    ownsNotebook: async (id) => id === MINE,
    list: async (id) =>
      [...rows.values()].filter((row) => row.notebookId === id && visible(row)),
    find: async (id) => visible(rows.get(id)),
    add: async ({ notebookId, filename }) => {
      if (notebookId !== MINE) return "notebook_not_found";
      return addSource({ filename });
    },
  };
  const change = (
    id: string,
    from: string,
    change: Partial<StoredSource>,
  ): boolean => {
    const row = rows.get(id);
    if (row?.state.status !== from) return false;
    rows.set(id, { ...row, ...change });
    return true;
  };
  const records: SourceRecords = {
    startProcessing: async ({ id, state }) =>
      change(id, state.status, {
        state: { status: "processing" },
        processingStartedAt: new Date(),
      }),
    markReady: async (id, result) =>
      change(id, "processing", { ...result, state: { status: "ready" } }),
    markFailed: async (id, from, error) =>
      change(id, from, { state: { status: "failed", error } }),
    remove: async (id) => void rows.delete(id),
    list: async (id) =>
      [...rows.values()].filter((row) => row.notebookId === id),
  };
  const files = {
    createUploadUrl: async (path: string) => `https://storage.test/${path}`,
    createDownloadUrl: async (path: string) => `https://storage.test/${path}`,
    read: async (path: string) => blobs.get(path) ?? null,
    remove: async (paths: string[]) =>
      paths.forEach((path) => blobs.delete(path)),
  };

  function addSource(change: Partial<StoredSource> = {}, blob?: Blob) {
    const id = `quelle-${rows.size + 1}`;
    const row: StoredSource = {
      id,
      notebookId: MINE,
      filename: "bericht.pdf",
      pageCount: null,
      state: { status: "uploading" },
      createdAt: new Date(),
      processingStartedAt: null,
      path: `ich/${MINE}/${id}.pdf`,
      document: null,
      ...change,
    };
    rows.set(id, row);
    if (blob) blobs.set(row.path, blob);
    return row;
  }

  const search = new FakeSearchIndex();
  const index = new NotebookIndex(search, {
    find: async (id) => stores.get(id) ?? null,
    claim: async (id, store) => {
      if (!stores.has(id)) stores.set(id, store);
      return stores.get(id)!;
    },
  });
  const reader = {
    read: vi
      .fn()
      .mockResolvedValue({ pageCount: 3, hasText: true, text: TEXT }),
  };

  const known = new Map<string, StoredSummary>();
  const suggested = new Map<string, string>();
  const summaries: OwnSummaries = { list: async () => known };
  const summaryRecords: SummaryRecords = {
    start: async (id, abandonedBefore) => {
      const before = known.get(id);
      if (before?.state.status === "ready") return false;
      if (before && before.startedAt >= abandonedBefore[before.state.status])
        return false;
      known.set(id, { startedAt: new Date(), state: { status: "running" } });
      return true;
    },
    finish: async (id, summary) => {
      if (!rows.has(id)) return;
      known.set(id, {
        startedAt: new Date(),
        state: summary
          ? { status: "ready", text: summary.text, topic: summary.topic }
          : { status: "failed" },
      });
      if (summary?.title) suggested.set(id, summary.title);
    },
    findTitle: async (id) => suggested.get(id) ?? null,
  };
  const summaryModel = new FakeSummaryModel();
  const titles: string[] = [];
  const names = {
    // Wie in der Datenbank: Nur der erste zählt.
    nameOnce: async (_id: string, title: string) => {
      if (titles.length === 0) titles.push(title);
    },
  };
  const deps = {
    own,
    records,
    files,
    index,
    reader,
    summaries,
    summaryRecords,
    summaryModel,
    names,
  };
  return {
    ...deps,
    deps,
    rows,
    blobs,
    stores,
    search,
    addSource,
    known,
    titles,
  };
}

let w: ReturnType<typeof world>;
let pdf: Blob;

beforeEach(async () => {
  w = world();
  pdf = await openAsBlob("tests/fixtures/upload/gut.pdf");
  // Fehler landen mit ihren Details im Server-Log.
  vi.spyOn(console, "error").mockImplementation(() => {});
});

const stateOf = (id: string) => w.rows.get(id)?.state;
const documents = () =>
  [...w.search.stores.values()].flatMap((store) => [...store.values()]);

async function run(id: string) {
  const started = await startProcessing(id, w.deps);
  if (started) await processSource(started, w.deps);
  return started !== null;
}

describe("Upload anfordern", () => {
  it("legt die Quelle an und nennt ihren Platz", async () => {
    const result = await requestUpload(
      { notebookId: MINE, filename: "a\u0000b.pdf", sizeBytes: 10 },
      w.deps,
    );
    expect(result).toMatchObject({
      source: { filename: "a b.pdf", state: { status: "uploading" } },
      uploadUrl: `https://storage.test/ich/${MINE}/quelle-1.pdf`,
    });
  });

  it("lehnt eine zu große Datei ab, ohne etwas anzulegen", async () => {
    const sizeBytes = 20 * 1024 * 1024 + 1;
    await expect(
      requestUpload({ notebookId: MINE, filename: "x", sizeBytes }, w.deps),
    ).resolves.toEqual({ refused: "too_large" });
    expect(w.rows.size).toBe(0);
  });

  it("gibt für ein fremdes Notebook keine URL heraus", async () => {
    await expect(
      requestUpload(
        { notebookId: FOREIGN, filename: "x", sizeBytes: 1 },
        w.deps,
      ),
    ).resolves.toEqual({ refused: "notebook_not_found" });
  });
});

describe("Verarbeiten", () => {
  it("macht eine geprüfte Datei bereit und durchsuchbar", async () => {
    const { id } = w.addSource({}, pdf);
    await run(id);
    expect(w.rows.get(id)).toMatchObject({
      state: { status: "ready" },
      pageCount: 3,
      document: expect.stringContaining("/documents/"),
    });
    expect(documents()).toEqual([id]);
  });

  it("nutzt einen Store pro Notebook, auch bei zwei ersten Uploads zugleich", async () => {
    const sources = [w.addSource({}, pdf), w.addSource({}, pdf)];
    await Promise.all(sources.map(({ id }) => run(id)));
    expect(w.search.stores.size).toBe(1);
    expect(documents().sort()).toEqual(sources.map(({ id }) => id));
  });

  it("importiert eine abgelehnte Datei nicht und löscht sie", async () => {
    w.reader.read.mockResolvedValue({ error: "damaged" });
    const { id } = w.addSource({}, pdf);
    await run(id);
    expect(stateOf(id)).toEqual({ status: "failed", error: "damaged" });
    expect(w.search.stores.size).toBe(0);
    expect(w.blobs.size).toBe(0);
    // Ein zweiter Versuch hilft hier nicht.
    await expect(run(id)).resolves.toBe(false);
  });

  it("meldet einen abgebrochenen Upload, wenn keine Datei da ist", async () => {
    const { id } = w.addSource();
    await run(id);
    expect(stateOf(id)).toEqual({ status: "failed", error: "upload_aborted" });
  });

  it.each([
    ["limit", "import_limit"],
    ["unavailable", "import_unavailable"],
    ["timeout", "import_timeout"],
    ["failed", "import_failed"],
  ] as const)(
    "Import scheitert mit %s: verständlicher Fehler, Wiederholen klappt",
    async (failure, error) => {
      const { id } = w.addSource({}, pdf);
      w.search.importError = new SearchIndexError(failure);
      await run(id);
      expect(stateOf(id)).toEqual({ status: "failed", error });

      w.search.importError = undefined;
      await expect(run(id)).resolves.toBe(true);
      expect(stateOf(id)).toEqual({ status: "ready" });
    },
  );

  it("ersetzt beim Wiederholen ein Dokument, das nach dem Zeitlimit noch ankam", async () => {
    const { id } = w.addSource({}, pdf);
    w.search.importError = new SearchIndexError("timeout");
    await run(id);
    w.search.importError = undefined;
    await w.search.importPdf({ store: w.stores.get(MINE)!, sourceId: id });

    await run(id);
    expect(documents()).toEqual([id]);
  });

  it("lässt nach einem Absturz einen neuen Versuch zu, vorher nicht", async () => {
    const minutesAgo = (minutes: number) =>
      new Date(Date.now() - minutes * 60_000);
    const state = { status: "processing" } as const;
    const active = w.addSource(
      { state, processingStartedAt: minutesAgo(1) },
      pdf,
    );
    const stalled = w.addSource(
      { state, processingStartedAt: minutesAgo(7) },
      pdf,
    );
    expect((await listSources(MINE, w.deps)).map((s) => s.state)).toEqual([
      state,
      { status: "failed", error: "interrupted" },
    ]);
    await expect(run(active.id)).resolves.toBe(false);
    await expect(run(stalled.id)).resolves.toBe(true);
    expect(stateOf(stalled.id)).toEqual({ status: "ready" });
  });

  it("ein unerwarteter Fehler lässt die Quelle nicht hängen", async () => {
    w.reader.read.mockRejectedValue(new Error("Worker weg"));
    const { id } = w.addSource({}, pdf);
    await run(id);
    expect(stateOf(id)).toEqual({ status: "failed", error: "interrupted" });
  });

  it("fasst eine fremde, erfundene oder fertige Quelle nicht an", async () => {
    const foreign = w.addSource({ notebookId: FOREIGN }, pdf);
    const ready = w.addSource({ state: { status: "ready" } }, pdf);
    for (const id of [foreign.id, ready.id, "erfunden"])
      await expect(run(id)).resolves.toBe(false);
    expect(stateOf(foreign.id)).toEqual({ status: "uploading" });
  });

  it("räumt auf, wenn der Nutzer die Quelle währenddessen löscht", async () => {
    const { id } = w.addSource({}, pdf);
    w.reader.read.mockImplementation(async () => {
      await removeSource(id, w.deps);
      return { pageCount: 3, hasText: true, text: TEXT };
    });
    await run(id);
    expect([w.rows.size, w.blobs.size, documents().length]).toEqual([0, 0, 0]);
  });

  it("räumt auch auf, wenn der Import danach scheitert und trotzdem ankam", async () => {
    const { id } = w.addSource({}, pdf);
    const arrive = w.search.importPdf.bind(w.search);
    vi.spyOn(w.search, "importPdf").mockImplementation(async (input) => {
      await removeSource(id, w.deps);
      await arrive(input);
      throw new SearchIndexError("timeout");
    });
    await run(id);
    expect([w.rows.size, w.blobs.size, documents().length]).toEqual([0, 0, 0]);
  });
});

describe("Datei öffnen", () => {
  it("gibt nur für eine eigene, geprüfte Datei eine URL heraus", async () => {
    const ready = { state: { status: "ready" } } as const;
    const mine = w.addSource(ready, pdf);
    await expect(openFile(mine.id, w.deps)).resolves.toBe(
      `https://storage.test/${mine.path}`,
    );
    const foreign = w.addSource({ ...ready, notebookId: FOREIGN }, pdf);
    const unchecked = w.addSource({}, pdf);
    for (const id of [foreign.id, unchecked.id, "erfunden"])
      await expect(openFile(id, w.deps)).resolves.toBeNull();
  });
});

describe("Abbrechen", () => {
  it("gilt nur für einen eigenen, laufenden Upload", async () => {
    const mine = w.addSource();
    const foreign = w.addSource({ notebookId: FOREIGN });
    const ready = w.addSource({ state: { status: "ready" } });
    for (const { id } of [mine, foreign, ready]) await abortUpload(id, w.deps);
    expect([mine, foreign, ready].map(({ id }) => stateOf(id))).toEqual([
      { status: "failed", error: "upload_aborted" },
      { status: "uploading" },
      { status: "ready" },
    ]);
  });
});

describe("Zusammenfassen", () => {
  const summaryOf = async (id: string) =>
    (await listSources(MINE, w.deps)).find((source) => source.id === id)
      ?.summary;
  const minutesAgo = (minutes: number) =>
    new Date(Date.now() - minutes * 60_000);
  const READY = { state: { status: "ready" }, document: "d" } as const;

  async function catchUp(id: string) {
    const source = await startSummary(id, w.deps);
    if (source) await catchUpSummary(source, w.deps);
    return source !== null;
  }

  it("gehört zur Verarbeitung und schlägt den Titel vor", async () => {
    const { id } = w.addSource({}, pdf);
    await run(id);
    expect(await summaryOf(id)).toMatchObject({
      status: "ready",
      topic: "Alles zu „Mietvertrag“",
    });
    expect(w.titles).toEqual(["Mietvertrag"]);
  });

  it("den Titel gibt nur die erste Datei, auch wenn eine spätere früher fertig ist", async () => {
    const first = w.addSource({}, pdf);
    const second = w.addSource({}, pdf);
    await run(second.id);
    expect(w.titles).toEqual([]);
    await run(first.id);
    expect(w.titles).toEqual(["Mietvertrag"]);
  });

  it("scheitert die erste erst danach, gibt ihn die nächste", async () => {
    const first = w.addSource({}, new Blob(["kein PDF"]));
    const second = w.addSource({}, pdf);
    await run(second.id);
    expect(w.titles).toEqual([]);
    await run(first.id);
    expect(stateOf(first.id)).toMatchObject({ status: "failed" });
    expect(w.titles).toEqual(["Mietvertrag"]);
  });

  it("scheitert nur ihre Zusammenfassung, bleibt das Notebook ohne Namen", async () => {
    const [first, second] = [w.addSource({}, pdf), w.addSource({}, pdf)];
    vi.spyOn(w.summaryModel, "summarize").mockRejectedValueOnce("Nein");
    await run(first.id);
    await run(second.id);
    expect(stateOf(first.id)).toEqual({ status: "ready" });
    expect(w.titles).toEqual([]);
  });

  it("die Datei ist bereit, auch wenn die Zusammenfassung noch läuft", async () => {
    let finish = () => {};
    vi.spyOn(w.summaryModel, "summarize").mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = () => resolve({ title: "T", topic: "t", text: "x" });
        }),
    );
    const { id } = w.addSource({}, pdf);
    const running = run(id);
    await vi.waitFor(() => expect(stateOf(id)).toEqual({ status: "ready" }));
    expect(await summaryOf(id)).toEqual({ status: "running" });
    finish();
    await running;
    expect(await summaryOf(id)).toMatchObject({ status: "ready" });
  });

  it.each([
    [
      "das Modell scheitert",
      () => vi.spyOn(w.summaryModel, "summarize").mockRejectedValue("Nein"),
    ],
    [
      "die Antwort ist leer",
      () =>
        vi
          .spyOn(w.summaryModel, "summarize")
          .mockResolvedValue({ title: "", topic: " ", text: "" }),
    ],
    [
      "die Tabelle fehlt",
      () => vi.spyOn(w.summaryRecords, "start").mockRejectedValue("Nein"),
    ],
    [
      "das Speichern scheitert",
      () => vi.spyOn(w.summaryRecords, "finish").mockRejectedValue("Nein"),
    ],
  ])("%s: Die Datei wird trotzdem bereit", async (_case, breakIt) => {
    breakIt();
    const { id } = w.addSource({}, pdf);
    await run(id);
    expect(stateOf(id)).toEqual({ status: "ready" });
    expect((await summaryOf(id))?.status).not.toBe("ready");
  });

  it("scheitert der Titel, bleibt die Zusammenfassung", async () => {
    vi.spyOn(w.names, "nameOnce").mockRejectedValue(new Error("Spalte fehlt"));
    const { id } = w.addSource({}, pdf);
    await run(id);
    expect(await summaryOf(id)).toMatchObject({ status: "ready" });
  });

  it("holt sie für eine Datei von früher nach, genau einmal", async () => {
    const { id } = w.addSource(READY, pdf);
    expect(await summaryOf(id)).toEqual({ status: "due" });
    expect(await Promise.all([catchUp(id), catchUp(id)])).toEqual([
      true,
      false,
    ]);
    expect(await summaryOf(id)).toMatchObject({ status: "ready" });
    expect(await catchUp(id)).toBe(false);
  });

  it("nach einem Fehler oder Absturz erst später wieder", async () => {
    const { id } = w.addSource(READY, pdf);
    const after = async (status: "failed" | "running", minutes: number) => {
      w.known.set(id, { startedAt: minutesAgo(minutes), state: { status } });
      return (await summaryOf(id))?.status;
    };
    expect(await after("failed", 9)).toBe("none");
    expect(await catchUp(id)).toBe(false);
    expect(await after("running", 1)).toBe("running");
    expect(await catchUp(id)).toBe(false);
    expect(await after("running", 3)).toBe("due");
    expect(await after("failed", 11)).toBe("due");
    expect(await catchUp(id)).toBe(true);
  });

  it("fasst nur eigene, bereite Dateien zusammen, und eine fehlende gilt als gescheitert", async () => {
    const foreign = w.addSource({ ...READY, notebookId: FOREIGN }, pdf);
    const waiting = w.addSource({}, pdf);
    for (const id of [foreign.id, waiting.id, "erfunden"])
      expect(await catchUp(id)).toBe(false);
    expect(w.known.size).toBe(0);

    const lost = w.addSource(READY);
    await catchUp(lost.id);
    expect(await summaryOf(lost.id)).toEqual({ status: "none" });
  });
});

describe("Löschen", () => {
  it("entfernt Dokument, Datei und Quelle", async () => {
    const { id } = w.addSource({}, pdf);
    await run(id);
    await expect(removeSource(id, w.deps)).resolves.toBe(true);
    expect([w.rows.size, w.blobs.size, documents().length]).toEqual([0, 0, 0]);
  });

  it("entfernt auch ein Dokument, dessen Import während des Löschens fertig wird", async () => {
    const { id } = w.addSource({}, pdf);
    const started = (await startProcessing(id, w.deps))!;
    const removeFiles = w.files.remove;
    vi.spyOn(w.files, "remove").mockImplementationOnce(async (paths) => {
      await processSource(started, w.deps);
      await removeFiles(paths);
    });
    await removeSource(id, w.deps);
    expect([w.rows.size, w.blobs.size, documents().length]).toEqual([0, 0, 0]);
  });

  it("entfernt auch eine Datei, deren Upload während des Löschens fertig wird", async () => {
    const { id, path } = w.addSource();
    const removeRow = w.records.remove;
    // Bis die Zeile weg ist, nimmt der Storage die Datei an.
    vi.spyOn(w.records, "remove").mockImplementationOnce(async (sourceId) => {
      w.blobs.set(path, pdf);
      await removeRow(sourceId);
    });
    await removeSource(id, w.deps);
    expect([w.rows.size, w.blobs.size]).toEqual([0, 0]);
  });

  it("behält die Quelle, wenn das Dokument sich nicht löschen lässt", async () => {
    const { id } = w.addSource({}, pdf);
    await run(id);
    vi.spyOn(w.search, "deleteDocument").mockRejectedValue(
      new SearchIndexError("failed"),
    );
    await expect(removeSource(id, w.deps)).rejects.toThrow("Suchindex");
    expect(stateOf(id)).toEqual({ status: "ready" });
  });

  it("räumt vor dem Löschen eines Notebooks Store und Dateien auf", async () => {
    await run(w.addSource({}, pdf).id);
    w.addSource({}, pdf);
    await expect(removeNotebookContents(MINE, w.deps)).resolves.toBe(true);
    expect([w.search.stores.size, w.blobs.size]).toEqual([0, 0]);
  });

  it("lässt Fremdes liegen", async () => {
    const { id } = w.addSource({ notebookId: FOREIGN }, pdf);
    w.stores.set(FOREIGN, await w.search.createStore());
    await expect(removeSource(id, w.deps)).resolves.toBe(false);
    await expect(removeNotebookContents(FOREIGN, w.deps)).resolves.toBe(false);
    expect([w.rows.size, w.blobs.size, w.search.stores.size]).toEqual([
      1, 1, 1,
    ]);
  });
});
