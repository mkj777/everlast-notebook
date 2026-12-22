import { beforeEach, expect, it, vi } from "vitest";
import type { StoredSource } from "@/modules/sources/application/ports";
import {
  createNotebook,
  deleteNotebook,
  listNotebooks,
  renameNotebook,
} from "./manage-notebooks";
import type { ListedNotebook } from "./ports";

const MINE = "mein-notebook";
const FOREIGN = "fremdes-notebook";

function world() {
  const titles = new Map([
    [MINE, "Meins"],
    [FOREIGN, "Fremdes"],
  ]);
  const own = {
    find: vi.fn(),
    list: vi.fn(),
    create: vi.fn(async () => "neu"),
    rename: vi.fn(async (id: string, title: string) => {
      if (id !== MINE) return false;
      titles.set(id, title);
      return true;
    }),
  };
  // Ein Notebook aus der Zeit mit Gemini File Search.
  const stores = new Set(["fileSearchStores/alt"]);
  const blobs = new Set(["ich/a.pdf", "ich/b.pdf"]);
  const sources = {
    own: {
      ownsNotebook: async (id: string) => id === MINE,
      list: async () => [...blobs].map((path) => ({ path }) as StoredSource),
      find: vi.fn(),
      add: vi.fn(),
    },
    files: {
      createUploadUrl: vi.fn(),
      createDownloadUrl: vi.fn(),
      read: vi.fn(),
      remove: vi.fn(async (paths: string[]) =>
        paths.forEach((path) => blobs.delete(path)),
      ),
    },
    oldStores: {
      find: async () => "fileSearchStores/alt",
      deleteStore: vi.fn(async (name: string) => void stores.delete(name)),
      deleteDocument: vi.fn(),
    },
  };
  const records = {
    remove: vi.fn(async (id: string) => {
      titles.delete(id);
      return [...blobs];
    }),
  };
  return { titles, own, stores, blobs, sources, records };
}

let w: ReturnType<typeof world>;
beforeEach(() => {
  w = world();
});

it("legt ein Notebook mit dem Standardtitel an", async () => {
  expect(await createNotebook(w.own)).toBe("neu");
  expect(w.own.create).toHaveBeenCalledWith("Unbenanntes Notebook");
});

const day = (number: number) => new Date(2026, 11, number);
const listed = (id: string, change: Partial<ListedNotebook> = {}) => ({
  id,
  title: id,
  changedAt: day(1),
  sources: [],
  lastQuestion: null,
  ...change,
});
const covers = (list: () => Promise<Set<string>>) => ({
  list,
  listGivenUp: async () => new Set<string>(),
  read: vi.fn(),
});

it("listet die zuletzt benutzten zuerst: umbenannt, Datei hinzugefügt oder gefragt", async () => {
  w.own.list.mockResolvedValue([
    listed("alt"),
    listed("gefragt", { lastQuestion: { text: "Wann?", askedAt: day(4) } }),
    listed("umbenannt", { changedAt: day(2) }),
    listed("ergänzt", {
      sources: [{ id: "a", ready: true, createdAt: day(3) }],
    }),
  ]);
  const notebooks = await listNotebooks({
    own: w.own,
    covers: covers(async () => new Set(["a"])),
  });
  expect(notebooks.map(({ id }) => id)).toEqual([
    "gefragt",
    "ergänzt",
    "umbenannt",
    "alt",
  ]);
  expect(notebooks[0]).toEqual({
    id: "gefragt",
    title: "gefragt",
    sourceCount: 0,
    usedAt: day(4),
    lastQuestion: "Wann?",
    covers: [],
  });
  expect(notebooks[1]?.covers).toEqual([{ sourceId: "a", image: "ready" }]);
});

it("zeigt die Notebooks auch, wenn die Deckblätter nicht zu lesen sind", async () => {
  vi.spyOn(console, "error").mockImplementationOnce(() => {});
  w.own.list.mockResolvedValue([
    listed("meins", {
      sources: [{ id: "a", ready: true, createdAt: day(1) }],
    }),
  ]);
  const notebooks = await listNotebooks({
    own: w.own,
    covers: covers(() => Promise.reject(new Error("Tabelle fehlt"))),
  });
  expect(notebooks[0]?.covers).toEqual([{ sourceId: "a", image: "due" }]);
});

it("benennt um und bereinigt den Titel", async () => {
  expect(await renameNotebook(MINE, "  Miete ", w.own)).toBe("ok");
  expect(w.titles.get(MINE)).toBe("Miete");
});

it("lehnt ungültige Titel und fremde Notebooks ab", async () => {
  expect(await renameNotebook(MINE, "  ", w.own)).toBe("empty");
  expect(await renameNotebook(MINE, "x".repeat(121), w.own)).toBe("too_long");
  expect(w.own.rename).not.toHaveBeenCalled();
  expect(await renameNotebook(FOREIGN, "Meins!", w.own)).toBe("not_found");
  expect(w.titles.get(FOREIGN)).toBe("Fremdes");
});

it("löscht Dateien, Store und Notebook", async () => {
  expect(await deleteNotebook(MINE, w)).toBe(true);
  expect(w.blobs.size).toBe(0);
  expect(w.stores.size).toBe(0);
  expect(w.titles.has(MINE)).toBe(false);
});

it("räumt auch weg, was ein laufender Upload während des Löschens anlegt", async () => {
  w.sources.files.remove.mockImplementationOnce(async () => {
    w.blobs.clear();
    w.blobs.add("ich/spaet.pdf");
    w.records.remove.mockResolvedValueOnce(["ich/spaet.pdf"]);
  });
  expect(await deleteNotebook(MINE, w)).toBe(true);
  expect(w.blobs.size).toBe(0);
  expect(w.stores.size).toBe(0);
});

it("rührt ein fremdes Notebook nicht an", async () => {
  expect(await deleteNotebook(FOREIGN, w)).toBe(false);
  expect(w.blobs.size).toBe(2);
  expect(w.stores.size).toBe(1);
  expect(w.records.remove).not.toHaveBeenCalled();
});

it.each(["Google", "Storage"])(
  "behält das Notebook, wenn %s ausfällt, und klappt beim zweiten Versuch",
  async (where) => {
    if (where === "Google")
      w.sources.oldStores.deleteStore.mockRejectedValueOnce(new Error());
    else w.sources.files.remove.mockRejectedValueOnce(new Error());

    await expect(deleteNotebook(MINE, w)).rejects.toThrow();
    expect(w.titles.has(MINE)).toBe(true);

    expect(await deleteNotebook(MINE, w)).toBe(true);
    expect(w.titles.has(MINE)).toBe(false);
    expect(w.blobs.size).toBe(0);
  },
);
