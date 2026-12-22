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
])("%s ergibt %o", { timeout: 20_000 }, async (name, expected) => {
  await expect(checkPdf(await upload(name), reader)).resolves.toEqual(expected);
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
    await expect(checkPdf(japanesePdf(), reader)).resolves.toEqual({
      pageCount: 1,
    });
  },
);

it("eine Seite mit sehr viel Text ist zu viel, auch in einer kleinen Datei", async () => {
  const line = "(Dieser Satz steht sehr oft auf derselben Seite.) Tj\n";
  const content = deflateSync(
    `BT /F 1 Tf 5 5 Td\n${line.repeat(65_000)}ET`,
  ).toString("latin1");
  const pdf = new Blob([
    Buffer.from(
      `%PDF-1.7
1 0 obj\n<</Type/Catalog/Pages 2 0 R>>\nendobj
2 0 obj\n<</Type/Pages/Count 1/Kids[3 0 R]>>\nendobj
3 0 obj\n<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F 5 0 R>>>>>>\nendobj
4 0 obj\n<</Filter/FlateDecode/Length ${content.length}>>\nstream\n${content}\nendstream\nendobj
5 0 obj\n<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>\nendobj
trailer\n<</Root 1 0 R>>\n%%EOF`,
      "latin1",
    ),
  ]);
  expect(pdf.size).toBeLessThan(20_000);
  await expect(checkPdf(pdf, reader)).resolves.toEqual({
    error: "too_complex",
  });
  // Es liegt am Text, nicht an Zeit oder Speicher.
  const patient = { ...PDF_LIMITS, maxCharacters: Infinity };
  await expect(checkPdf(pdf, reader, patient)).resolves.toEqual({
    pageCount: 1,
  });
});

it(
  "viel Vektorgrafik mit wenig Text ist nicht zu viel",
  { timeout: 20_000 },
  async () => {
    const content = deflateSync(
      `BT /F 12 Tf 20 800 Td (${"Ein Plan mit sehr vielen Linien und wenig Text. ".repeat(2)}) Tj ET
${"0 0 m 500 700 l S\n".repeat(1_000_000)}`,
    ).toString("latin1");
    const pdf = new Blob([
      Buffer.from(
        `%PDF-1.7
1 0 obj\n<</Type/Catalog/Pages 2 0 R>>\nendobj
2 0 obj\n<</Type/Pages/Count 1/Kids[3 0 R]>>\nendobj
3 0 obj\n<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F 5 0 R>>>>>>\nendobj
4 0 obj\n<</Filter/FlateDecode/Length ${content.length}>>\nstream\n${content}\nendstream\nendobj
5 0 obj\n<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>\nendobj
trailer\n<</Root 1 0 R>>\n%%EOF`,
        "latin1",
      ),
    ]);
    await expect(checkPdf(pdf, reader)).resolves.toEqual({ pageCount: 1 });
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
  await expect(checkPdf(pdf, reader)).resolves.toEqual({ pageCount });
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
  expect(results.slice(1)).toEqual(
    Array(5).fill({ pageCount: 1, hasText: true }),
  );
  expect(most).toBe(2);
});
