import { expect, it } from "vitest";
import { overviewOf } from "./overview";

const files = (count: number, length = 20) =>
  Array.from({ length: count }, (_, index) => ({
    filename: `datei-${index + 1}.pdf`,
    summary: { text: "Lang.".padEnd(length, "x"), topic: "Kurz" },
  }));

it("nennt jede Datei, auch ohne Zusammenfassung", () => {
  expect(overviewOf([...files(1, 5), { filename: "neu.pdf" }])).toBe(
    "- datei-1.pdf: Lang.\n- neu.pdf",
  );
});

it("bei vielen Dateien reicht das Thema", () => {
  expect(overviewOf(files(5))).not.toContain("Kurz");
  expect(overviewOf(files(6))).toBe(
    [1, 2, 3, 4, 5, 6].map((n) => `- datei-${n}.pdf: Kurz`).join("\n"),
  );
});

it("bleibt auch bei tausend Dateien kurz und sagt, wie viele fehlen", () => {
  const overview = overviewOf(files(1_000));
  expect(overview.length).toBeLessThan(6_100);
  const listed = overview.split("\n").length - 1;
  expect(overview).toContain(`- und ${1_000 - listed} weitere Dateien`);
});

it("ein sehr langer Dateiname verdrängt nichts", () => {
  expect(overviewOf([{ filename: "🙂".repeat(255) }])).toBe(
    `- ${"🙂".repeat(100)}`,
  );
});
