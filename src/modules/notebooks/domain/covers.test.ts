import { expect, it } from "vitest";
import { pickCovers } from "./covers";

const source = (id: string, ready = true) => ({ id, ready });

it("zeigt höchstens zwei Dateien, die ältesten zuerst", () => {
  expect(
    pickCovers([source("a"), source("b"), source("c")], new Set("abc")),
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
    ),
  ).toEqual([
    { sourceId: "mit", image: "ready" },
    { sourceId: "ohne", image: "due" },
  ]);
  expect(pickCovers([source("kaputt", false)], new Set())).toEqual([
    { sourceId: "kaputt", image: "none" },
  ]);
});
