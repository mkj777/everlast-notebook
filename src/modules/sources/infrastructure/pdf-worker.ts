import { parentPort, workerData } from "node:worker_threads";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import * as pdfjsWorker from "pdfjs-dist/legacy/build/pdf.worker.mjs";

/**
 * Läuft in einem eigenen Thread, den `WorkerPdfReader` jederzeit beenden kann. Importiert nichts aus dem
 * Projekt, denn in Tests lädt Node die Datei direkt.
 */
const { data, maxPages } = workerData as { data: Uint8Array; maxPages: number };

/** Ein Scan trägt oft einen kurzen Stempel oder eine Seitenzahl als Text. Das reicht nicht für Zitate. */
const MIN_LETTERS = 50;

// Sonst lädt pdf.js seinen Worker zur Laufzeit nach und findet ihn im gebauten Server nicht.
Object.assign(globalThis, { pdfjsWorker });

async function read() {
  const pdf = await getDocument({
    data,
    verbosity: 0,
    disableFontFace: true,
    useSystemFonts: false,
    // Ohne diese Tabellen liefern viele japanische, chinesische und koreanische PDFs keinen Text.
    // Ein Pfad ab dem Projekt, den `next.config.ts` mit ins Server-Bundle nimmt.
    cMapUrl: `${process.cwd()}/node_modules/pdfjs-dist/cmaps/`,
    cMapPacked: true,
  }).promise;
  const pageCount = pdf.numPages;
  if (pageCount > maxPages) return { pageCount, hasText: false };

  for (let number = 1; number <= pageCount; number++) {
    const page = await pdf.getPage(number);
    const { items } = await page.getTextContent();
    const text = items.map((item) => ("str" in item ? item.str : "")).join("");
    // Eine Seite mit Text genügt. Bei den meisten PDFs ist nach der ersten Schluss.
    if (text.replace(/[^\p{L}\p{N}]/gu, "").length >= MIN_LETTERS)
      return { pageCount, hasText: true };
    page.cleanup();
  }
  return { pageCount, hasText: false };
}

parentPort?.postMessage(
  await read().catch((error: Error) => ({
    error:
      error.name === "PasswordException" ? "password_protected" : "damaged",
  })),
);
