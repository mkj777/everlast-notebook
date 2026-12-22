import { expect, it } from "vitest";
import { cleanFilename } from "./filename";

it.each([
  ["Bericht 2026.pdf", "Bericht 2026.pdf"],
  // HTML bleibt Text. Die Oberfläche maskiert es.
  ["<img src=x onerror=alert(1)>.pdf", "<img src=x onerror=alert(1)>.pdf"],
  ["a\u0000b\nc\t d.pdf", "a b c d.pdf"],
  ["rechnung\u202Efdp.exe", "rechnung fdp.exe"],
  ["U\u0308bersicht.pdf", "Übersicht.pdf"],
  ["\u200B\u0007 ", "Unbenannt.pdf"],
  ["", "Unbenannt.pdf"],
])("%j wird zu %j", (name, expected) => {
  expect(cleanFilename(name)).toBe(expected);
});

it("kürzt auf 255 Zeichen, ohne ein Emoji zu zerschneiden", () => {
  const cleaned = cleanFilename("😀".repeat(300));
  expect([...cleaned]).toHaveLength(255);
  expect(cleaned.isWellFormed()).toBe(true);
});
