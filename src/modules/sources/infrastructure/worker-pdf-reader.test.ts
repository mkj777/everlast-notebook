import { openAsBlob } from "node:fs";
import type { Worker } from "node:worker_threads";
import { deflateSync } from "node:zlib";
import { expect, it } from "vitest";
import { checkPdf } from "../application/check-pdf";
import { PDF_LIMITS } from "../domain/limits";
import { WorkerPdfReader } from "./worker-pdf-reader";

const upload = (name: string) => openAsBlob(`tests/fixtures/upload/${name}`);
const reader = new WorkerPdfReader();

it.each([
  ["gut.pdf", { pageCount: 1 }],
  ["kein-pdf.pdf", { error: "not_pdf" }],
  ["kaputt.pdf", { error: "damaged" }],
  ["passwort.pdf", { error: "password_protected" }],
  ["scan.pdf", { error: "no_text" }],
  ["301-seiten.pdf", { error: "too_many_pages" }],
  ["speicherbombe.pdf", { error: "too_complex" }],
  ["spaete-bombe.pdf", { error: "too_complex" }],
  ["textflut.pdf", { error: "too_complex" }],
])("%s ergibt %o", { timeout: 20_000 }, async (name, expected) => {
  await expect(checkPdf(await upload(name), reader)).resolves.toMatchObject(
    expected,
  );
});

/** Eine Seite in einer japanischen Schrift, deren Zeichen erst die CMap `UniJIS-UCS2-H` übersetzt. */
function japanesePdf() {
  const content = `BT /F1 12 Tf 20 100 Td <${"65E5".repeat(60)}> Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 800 200] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type0 /BaseFont /HeiseiMin-W3 /Encoding /UniJIS-UCS2-H /DescendantFonts [6 0 R] >>",
    "<< /Type /Font /Subtype /CIDFontType0 /BaseFont /HeiseiMin-W3 /CIDSystemInfo << /Registry (Adobe) /Ordering (Japan1) /Supplement 2 >> >>",
  ];
  const body = objects.map((o, i) => `${i + 1} 0 obj\n${o}\nendobj\n`).join("");
  return new Blob([`%PDF-1.7\n${body}trailer\n<< /Root 1 0 R >>\n%%EOF`]);
}

it(
  "liest Text, für den es eine CMap braucht",
  { timeout: 20_000 },
  async () => {
    await expect(checkPdf(japanesePdf(), reader)).resolves.toMatchObject({
      pageCount: 1,
    });
  },
);

/** Eine Seite mit diesem Inhalt, gepackt wie in echten Dateien. */
function pageWith(content: string) {
  const packed = deflateSync(content).toString("latin1");
  const objects = [
    "<</Type/Catalog/Pages 2 0 R>>",
    "<</Type/Pages/Count 1/Kids[3 0 R]>>",
    "<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F 5 0 R>>>>>>",
    `<</Filter/FlateDecode/Length ${packed.length}>>\nstream\n${packed}\nendstream`,
    "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>",
  ];
  const body = objects.map((o, i) => `${i + 1} 0 obj\n${o}\nendobj\n`).join("");
  const file = `%PDF-1.7\n${body}trailer\n<</Root 1 0 R>>\n%%EOF`;
  return new Blob([Buffer.from(file, "latin1")]);
}

it("zählt auch Text neben der Seite", async () => {
  // Alles in einer Zeile: Schon nach dem zweiten Satz ist der Rand der Seite erreicht.
  const line = "(Dieser Satz steht sehr oft neben der Seite.) Tj\n";
  const read = (lines: number) =>
    checkPdf(pageWith(`BT /F 12 Tf 5 5 Td\n${line.repeat(lines)}ET`), reader);
  await expect(read(2_000)).resolves.toMatchObject({ pageCount: 1 });
  await expect(read(3_000)).resolves.toEqual({ error: "too_complex" });
});

it("zählt auch Text, der beim Lesen länger wird", async () => {
  // Die Tabelle macht aus jedem „A“ das Zeichen U+FDFA, und das liest pdf.js als 18 Zeichen mit 33 Bytes.
  const cmap =
    "1 begincodespacerange <00> <FF> endcodespacerange 1 beginbfchar <41> <FDFA> endbfchar";
  const read = (count: number) => {
    const content = `BT /F 0.1 Tf 5 800 Td (${"A".repeat(count)}) Tj ET`;
    const objects = [
      "<</Type/Catalog/Pages 2 0 R>>",
      "<</Type/Pages/Count 1/Kids[3 0 R]>>",
      "<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F 5 0 R>>>>>>",
      `<</Length ${content.length}>>\nstream\n${content}\nendstream`,
      "<</Type/Font/Subtype/Type1/BaseFont/Helvetica/ToUnicode 6 0 R>>",
      `<</Length ${cmap.length}>>\nstream\n${cmap}\nendstream`,
    ];
    const body = objects
      .map((o, i) => `${i + 1} 0 obj\n${o}\nendobj\n`)
      .join("");
    return checkPdf(
      new Blob([`%PDF-1.7\n${body}trailer\n<</Root 1 0 R>>\n%%EOF`]),
      reader,
    );
  };
  await expect(read(3_000)).resolves.toMatchObject({ pageCount: 1 });
  await expect(read(3_100)).resolves.toEqual({ error: "too_complex" });
});

it(
  "viel Vektorgrafik mit wenig Text ist nicht zu viel",
  { timeout: 20_000 },
  async () => {
    const text = "Ein Plan mit sehr vielen Linien und wenig Text. ".repeat(2);
    const lines = "0 0 m 500 700 l S\n".repeat(1_000_000);
    const pdf = pageWith(`BT /F 12 Tf 20 800 Td (${text}) Tj ET\n${lines}`);
    await expect(checkPdf(pdf, reader)).resolves.toMatchObject({
      pageCount: 1,
    });
  },
);

it("ein PDF über 20 MB wird gar nicht erst geöffnet", async () => {
  const good = await upload("gut.pdf");
  const tooLarge = new Blob([good, " ".repeat(PDF_LIMITS.maxBytes)]);
  await expect(checkPdf(tooLarge, reader)).resolves.toEqual({
    error: "too_large",
  });
});

it.each([
  ["bdsg.pdf", 46],
  ["nist-csf.pdf", 32],
  ["ragas.pdf", 8],
])("ein echtes PDF: %s", async (name, pageCount) => {
  const pdf = await openAsBlob(`tests/fixtures/retrieval/${name}`);
  await expect(checkPdf(pdf, reader)).resolves.toMatchObject({ pageCount });
});

it("liefert den Text jeder Seite mit Zeilen", async () => {
  const pdf = await openAsBlob("tests/fixtures/retrieval/testaufgabe.pdf");
  const checked = await checkPdf(pdf, reader);
  if ("error" in checked) throw new Error(checked.error);
  const { pages, pageCount } = checked;
  expect(pages).toHaveLength(pageCount);
  expect(pages.join("\n").split("\n").length).toBeGreaterThan(20);
  expect(pages[0]).toContain("NotebookLM");
  expect(pages.at(-1)).toContain("Loom");
});

it("zählt den Text aller Seiten zusammen", async () => {
  const pdf = await upload("301-seiten.pdf");
  const read = (maxChars: number) =>
    reader.read(pdf, { ...PDF_LIMITS, maxPages: 301, maxChars });
  await expect(read(20_000)).resolves.toEqual({ error: "too_complex" });
  await expect(read(30_000)).resolves.toMatchObject({
    pageCount: 301,
    hasText: true,
  });
});

it("eine kaputte Seite macht die übrigen nicht unlesbar", async () => {
  const good = await (await upload("spaete-bombe.pdf")).text();
  // Seite 2 verweist jetzt auf einen Inhalt, den es nicht gibt.
  const pdf = new Blob([good.replace("/Contents 6 0 R", "/Contents (x) R")]);
  await expect(reader.read(pdf, PDF_LIMITS)).resolves.toMatchObject({
    pageCount: 2,
    hasText: true,
  });
});

it("bricht nach Ablauf der Zeit ab", async () => {
  const hurried = new WorkerPdfReader({ timeMs: 1, memoryMb: 512 });
  await expect(
    hurried.read(await upload("gut.pdf"), PDF_LIMITS),
  ).resolves.toEqual({ error: "too_complex" });
});

it("liest höchstens zwei Dateien zugleich, auch nach einem Abbruch", async () => {
  const pdf = await upload("gut.pdf");
  const hurried = new WorkerPdfReader({ timeMs: 1, memoryMb: 512 });
  let active = 0;
  let most = 0;
  const count = (worker: Worker) => {
    most = Math.max(most, ++active);
    worker.once("exit", () => active--);
  };
  process.on("worker", count);
  const results = await Promise.all([
    hurried.read(pdf, PDF_LIMITS),
    ...Array.from({ length: 5 }, () => reader.read(pdf, PDF_LIMITS)),
  ]);
  process.off("worker", count);
  expect(results.slice(1)).toMatchObject(
    Array(5).fill({ pageCount: 1, hasText: true }),
  );
  expect(most).toBe(2);
});
