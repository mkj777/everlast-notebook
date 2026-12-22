import { beforeEach, expect, it, vi } from "vitest";
import { NotebookIndex } from "@/modules/retrieval/application/notebook-index";
import { FakeSearchIndex } from "@/modules/retrieval/infrastructure/fake-search-index";
import type { StoredSource } from "@/modules/sources/application/ports";
import {
  createNotebook,
  deleteNotebook,
  listNotebooks,
  renameNotebook,
} from "./manage-notebooks";

const MINE = "mein-notebook";
const FOREIGN = "fremdes-notebook";

async function world() {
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
  const search = new FakeSearchIndex();
  const store = await search.createStore();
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
    index: new NotebookIndex(search, {
      find: async () => store,
      claim: async () => store,
    }),
  };
  const records = {
    remove: vi.fn(async (id: string) => {
      titles.delete(id);
      return { paths: [...blobs], store: store as string | null };
    }),
  };
  return { titles, own, search, blobs, sources, records };
}

let w: Awaited<ReturnType<typeof world>>;
beforeEach(async () => {
  w = await world();
});

it("legt ein Notebook mit dem Standardtitel an", async () => {
  expect(await createNotebook(w.own)).toBe("neu");
  expect(w.own.create).toHaveBeenCalledWith("Unbenanntes Notebook");
});

it("listet die zuletzt geänderten zuerst", async () => {
  const at = (id: string, day: number) => ({
    id,
    title: id,
    sourceCount: 0,
    changedAt: new Date(2026, 11, day),
  });
  w.own.list.mockResolvedValue([at("alt", 1), at("neu", 3), at("mittel", 2)]);
  expect((await listNotebooks(w.own)).map(({ id }) => id)).toEqual([
    "neu",
    "mittel",
    "alt",
  ]);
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
  expect(w.search.stores.size).toBe(0);
  expect(w.titles.has(MINE)).toBe(false);
});

it("räumt auch weg, was ein laufender Upload während des Löschens anlegt", async () => {
  w.sources.files.remove.mockImplementationOnce(async () => {
    w.blobs.clear();
    w.blobs.add("ich/spaet.pdf");
    w.records.remove.mockResolvedValueOnce({
      paths: ["ich/spaet.pdf"],
      store: await w.search.createStore(),
    });
  });
  expect(await deleteNotebook(MINE, w)).toBe(true);
  expect(w.blobs.size).toBe(0);
  expect(w.search.stores.size).toBe(0);
});

it("rührt ein fremdes Notebook nicht an", async () => {
  expect(await deleteNotebook(FOREIGN, w)).toBe(false);
  expect(w.blobs.size).toBe(2);
  expect(w.search.stores.size).toBe(1);
  expect(w.records.remove).not.toHaveBeenCalled();
});

it.each(["Google", "Storage"])(
  "behält das Notebook, wenn %s ausfällt, und klappt beim zweiten Versuch",
  async (where) => {
    if (where === "Google")
      vi.spyOn(w.search, "deleteStore").mockRejectedValueOnce(new Error());
    else w.sources.files.remove.mockRejectedValueOnce(new Error());

    await expect(deleteNotebook(MINE, w)).rejects.toThrow();
    expect(w.titles.has(MINE)).toBe(true);

    expect(await deleteNotebook(MINE, w)).toBe(true);
    expect(w.titles.has(MINE)).toBe(false);
    expect(w.blobs.size).toBe(0);
  },
);
