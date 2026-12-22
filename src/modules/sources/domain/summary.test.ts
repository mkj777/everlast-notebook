import { expect, it } from "vitest";
import { excerptOf, parseSummary } from "./summary";

it("ein kurzer Text geht ganz an das Modell", () => {
  const text = "x".repeat(24_000);
  expect(excerptOf(text)).toBe(text);
});

it("von 300 dichten Seiten bleiben der Anfang und Stellen aus dem ganzen Rest", () => {
  const pages = Array.from(
    { length: 300 },
    (_, page) => `Seite ${page + 1}: ${"Text ".repeat(1_000)}`,
  );
  const excerpt = excerptOf(pages.join("\n\n"));
  expect(excerpt.length).toBeLessThan(25_000);
  expect(excerpt.startsWith("Seite 1: ")).toBe(true);
  expect(excerpt.split("\n[…]\n")).toHaveLength(13);
});

it("eine Zeile Text ohne unsichtbare Zeichen, zu Langes endet nach einem Wort", () => {
  expect(
    parseSummary({
      topic: " Miete\u202E\n und\u0000 Kaution ",
      text: "Wort ".repeat(200),
      title: "",
    }),
  ).toEqual({
    title: null,
    topic: "Miete und Kaution",
    text: `${"Wort ".repeat(119)}Wort …`,
  });
});

it.each([
  { text: "", topic: "Miete" },
  { text: "Ein Mietvertrag.", topic: "\u200b \n" },
])("ohne Text oder Thema ist es keine: %o", (raw) => {
  expect(parseSummary({ ...raw, title: "Miete" })).toBeNull();
});
