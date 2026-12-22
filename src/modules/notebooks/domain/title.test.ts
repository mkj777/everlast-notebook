import { expect, it } from "vitest";
import { parseTitle } from "./title";

it.each([
  ["Verträge", "Verträge"],
  ["  Miete \n 2026 ", "Miete 2026"],
  ["<b>fett</b>", "<b>fett</b>"],
  ["a\u0000b", "a b"],
  ["\u202Egpj", "gpj"],
  ["Ver\u00ADtrag", "Vertrag"],
  ["👩‍💻 Arbeit", "👩‍💻 Arbeit"],
  ["x".repeat(120), "x".repeat(120)],
  // Ein Emoji zählt als ein Zeichen, obwohl es in UTF-16 zwei sind.
  ["😀".repeat(120), "😀".repeat(120)],
  [` ${"x".repeat(120)} `, "x".repeat(120)],
])("speichert %j als %j", (raw, title) => {
  expect(parseTitle(raw)).toEqual({ title });
});

it.each(["", "   ", "\n\t", "\u00A0", "\u200B", "\u200D"])(
  "lehnt %j als leer ab",
  (raw) => {
    expect(parseTitle(raw)).toEqual({ error: "empty" });
  },
);

it.each(["x".repeat(121), "😀".repeat(121)])("lehnt 121 Zeichen ab", (raw) => {
  expect(parseTitle(raw)).toEqual({ error: "too_long" });
});
