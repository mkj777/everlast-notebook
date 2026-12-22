import { beforeEach, expect, it, vi } from "vitest";
import { COVER } from "../domain/cover";
import { saveCover, startCover } from "./covers";
import type { StoredSource } from "./ports";

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);

function world(status: StoredSource["state"]["status"]) {
  const images = new Map<string, Uint8Array | null>();
  return {
    images,
    own: {
      find: async (id: string) =>
        id === "meine" ? ({ id, state: { status } } as StoredSource) : null,
      ownsNotebook: vi.fn(),
      list: vi.fn(),
      add: vi.fn(),
    },
    covers: {
      list: async () =>
        new Set([...images].flatMap(([id, image]) => (image ? [id] : []))),
      listGivenUp: vi.fn(),
      read: vi.fn(),
    },
    coverRecords: {
      start: vi.fn(async (id: string) => {
        if (images.has(id)) return false;
        images.set(id, null);
        return true;
      }),
      save: vi.fn(async (id: string, image: Uint8Array) => {
        if (images.get(id) !== null) return false;
        images.set(id, image);
        return true;
      }),
    },
  };
}

let w: ReturnType<typeof world>;
beforeEach(() => {
  w = world("ready");
});

it("zeichnet einmal und sagt danach, dass es das Bild gibt", async () => {
  expect(await startCover("meine", w)).toBe("started");
  // Ein zweiter Tab wartet nicht und zeichnet nicht doppelt.
  expect(await startCover("meine", w)).toBeNull();
  expect(await saveCover("meine", JPEG, w)).toBe(true);
  expect(await startCover("meine", w)).toBe("exists");
  expect(await saveCover("meine", JPEG, w)).toBe(false);
});

it("nimmt für eine fremde Datei nichts an", async () => {
  expect(await startCover("fremde", w)).toBeNull();
  expect(await saveCover("fremde", JPEG, w)).toBe(false);
  expect(w.coverRecords.start).not.toHaveBeenCalled();
  expect(w.coverRecords.save).not.toHaveBeenCalled();
});

it("wartet, bis die Datei geprüft ist", async () => {
  expect(await startCover("meine", world("processing"))).toBeNull();
  expect(await startCover("meine", world("failed"))).toBeNull();
});

it.each([
  ["HTML", new TextEncoder().encode("<script>")],
  ["nichts", new Uint8Array()],
  ["ein zu großes Bild", new Uint8Array(COVER.maxBytes + 1).fill(0xff)],
])("lehnt %s ab", async (_, image) => {
  await startCover("meine", w);
  if (image.length > 1) image[1] = image[0] === 0xff ? 0xd8 : image[1]!;
  expect(await saveCover("meine", image, w)).toBe(false);
  expect(w.coverRecords.save).not.toHaveBeenCalled();
});
