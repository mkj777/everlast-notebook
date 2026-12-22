import { expect, it } from "vitest";
import { selectPassages, splitPages, type RankedPassage } from "./passages";

const SENTENCE = "Dieser Satz hat genau vierzig Buchstaben. ";

it("zerlegt Seiten am Satzende, und jeder Abschnitt kennt seine Seite", () => {
  const passages = splitPages(["Kurze\n  Seite.", " \n ", SENTENCE.repeat(60)]);
  expect(passages[0]).toEqual({ page: 1, text: "Kurze Seite." });
  expect(passages.slice(1).map(({ page }) => page)).toEqual([3, 3, 3]);
  for (const { text } of passages.slice(1)) {
    expect(text).toMatch(/^Dieser .*\.$/);
    expect(text.length).toBeLessThanOrEqual(1_100);
  }
  // Nichts geht verloren.
  expect(
    passages
      .slice(1)
      .map(({ text }) => text)
      .join(" "),
  ).toBe(SENTENCE.repeat(60).trim());
});

it("kommt auch mit Text ohne Sätze, ohne Leerzeichen und mit kaputten Zeichen zurecht", () => {
  const words = splitPages(["wort ".repeat(500)]);
  expect(words.every(({ text }) => /^(wort ?)+$/.test(text))).toBe(true);
  const solid = splitPages(["🙂".repeat(1_500) + "\0Ende\uD800"]);
  expect(solid.every(({ text }) => text.length <= 1_100)).toBe(true);
  expect(solid.every(({ text }) => text.isWellFormed())).toBe(true);
  expect(solid.at(-1)?.text).not.toContain("\0");
});

it("misst in Bytes, damit auch japanischer Text in der Datenbank nicht mehr Platz braucht", () => {
  const text = "日本語の文章".repeat(300);
  const passages = splitPages([text]);
  for (const passage of passages)
    expect(Buffer.byteLength(passage.text)).toBeLessThanOrEqual(1_100);
  expect(passages.map((passage) => passage.text).join("")).toBe(text);
});

const file = (
  sourceId: string,
  distances: number[],
  length = 900,
): RankedPassage[] =>
  distances.map((distance, position) => ({
    sourceId,
    position,
    page: position + 1,
    text: "x".repeat(length),
    distance,
  }));
const places = (passages: RankedPassage[]) =>
  passages.map(({ sourceId, position }) => `${sourceId}${position}`);
const lengthOf = (passages: RankedPassage[]) =>
  passages.reduce((sum, { text }) => sum + text.length, 0);

it("passt alles hinein, bekommt das Modell alles in der Reihenfolge der Dateien", () => {
  const found = [...file("b", [0.9, 0.1]), ...file("a", [0.5])];
  expect(places(selectPassages(found.toReversed()))).toEqual([
    "a0",
    "b0",
    "b1",
  ]);
});

it("wenige Dateien: Jede kommt zu Wort, auch wenn eine viel besser passt", () => {
  const long = file("a", Array<number>(100).fill(0.1));
  const other = file("b", [0.8, 0.7, 0.6, 0.5, 0.4, 0.3]);
  const chosen = selectPassages([...long, ...other]);
  expect(lengthOf(chosen)).toBeLessThanOrEqual(27_000);
  // Der Anfang und die vier besten.
  expect(places(chosen.filter(({ sourceId }) => sourceId === "b"))).toEqual([
    "b0",
    "b2",
    "b3",
    "b4",
    "b5",
  ]);
});

it("30 Dateien: von jeder der Anfang, und die besten Stellen in voller Länge", () => {
  const found = Array.from({ length: 30 }, (_, index) =>
    file(
      `${index}-`,
      Array.from({ length: 40 }, (_, at) =>
        index === 7 && at < 3 ? 0.1 : 0.5,
      ),
    ),
  ).flat();
  const chosen = selectPassages(found);
  expect(lengthOf(chosen)).toBeLessThanOrEqual(27_000);
  expect(chosen.filter(({ position }) => position === 0)).toHaveLength(30);
  const best = chosen.filter(({ distance }) => distance === 0.1);
  expect(best.map(({ text }) => text.length)).toEqual([900, 900, 900]);
});
