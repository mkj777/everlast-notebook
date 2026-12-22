import { parentPort, workerData } from "node:worker_threads";
import {
  getDocument,
  type PDFDocumentProxy,
} from "pdfjs-dist/legacy/build/pdf.mjs";
import * as pdfjsWorker from "pdfjs-dist/legacy/build/pdf.worker.mjs";

/**
 * Läuft in einem eigenen Thread, den `WorkerPdfReader` jederzeit beenden kann. Importiert nichts aus dem
 * Projekt, denn in Tests lädt Node die Datei direkt.
 */
const { data, maxPages, maxChars } = workerData as {
  data: Uint8Array;
  maxPages: number;
  maxChars: number;
};

/** Ein Scan trägt oft einen kurzen Stempel oder eine Seitenzahl als Text. Das reicht nicht für Zitate. */
const MIN_LETTERS = 50;

/** So viel Text auf einer einzigen Seite hat kein Dokument. Der Browser müsste ihn beim Ansehen ganz durchsuchen. */
const MAX_CHARS_PER_PAGE = 100_000;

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
  if (pageCount > maxPages) return { pageCount, hasText: false, text: "" };

  // Eine Seite mit Text genügt, gelesen werden trotzdem alle: Auf jeder kann eine Bombe stecken, und nach
  // dieser Prüfung öffnen Google und der Browser die Datei.
  let hasText = false;
  let chars = 0;
  const pages: string[] = [];
  let broken: unknown;
  for (let number = 1; number <= pageCount; number++) {
    const text = await textOf(pdf, number).catch((error: unknown) => {
      broken ??= error;
      return "";
    });
    chars += text.length;
    if (text.length > MAX_CHARS_PER_PAGE || chars > maxChars)
      return { error: "too_complex" };
    pages.push(text);
    hasText ||= text.replace(/[^\p{L}\p{N}]/gu, "").length >= MIN_LETTERS;
  }
  // Eine kaputte Seite stört nicht, solange andere lesbar sind.
  if (!hasText && broken) throw broken;
  return { pageCount, hasText, text: pages.join("\n\n") };
}

async function textOf(pdf: PDFDocumentProxy, number: number) {
  const page = await pdf.getPage(number);
  const { items } = await page.getTextContent();
  page.cleanup();
  return items
    .map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : ""))
    .join("");
}

parentPort?.postMessage(
  await read().catch((error: Error) => ({
    error:
      error.name === "PasswordException" ? "password_protected" : "damaged",
  })),
);
