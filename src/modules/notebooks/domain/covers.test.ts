import { expect, it } from "vitest";
import { pickCovers } from "./covers";

const source = (id: string, ready = true) => ({ id, ready });

it("zeigt höchstens zwei Dateien, die ältesten zuerst", () => {
  expect(
    pickCovers(
      [source("a"), source("b"), source("c")],
      new Set("abc"),
      new Set(),
    ),
  ).toEqual([
    { sourceId: "a", image: "ready" },
    { sourceId: "b", image: "ready" },
  ]);
});

it("zieht Dateien mit Bild vor, danach die, die noch eins bekommen können", () => {
  expect(
    pickCovers(
      [source("kaputt", false), source("ohne"), source("mit")],
      new Set(["mit"]),
      new Set(),
    ),
  ).toEqual([
    { sourceId: "mit", image: "ready" },
    { sourceId: "ohne", image: "due" },
  ]);
  const broken = pickCovers([source("kaputt", false)], new Set(), new Set());
  expect(broken).toEqual([{ sourceId: "kaputt", image: "none" }]);
});

it("stellt aufgegebene Deckblätter hinter die, die sich noch zeichnen lassen", () => {
  expect(
    pickCovers(
      [source("a"), source("b"), source("c")],
      new Set(),
      new Set(["a", "b"]),
    ),
  ).toEqual([
    { sourceId: "c", image: "due" },
    { sourceId: "a", image: "none" },
  ]);
});
