import { openAsBlob } from "node:fs";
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
