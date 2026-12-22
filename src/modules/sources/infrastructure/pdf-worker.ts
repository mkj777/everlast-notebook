import { parentPort, workerData } from "node:worker_threads";
import {
  getDocument,
  OPS,
  type PDFPageProxy,
} from "pdfjs-dist/legacy/build/pdf.mjs";
import * as pdfjsWorker from "pdfjs-dist/legacy/build/pdf.worker.mjs";

/**
 * Läuft in einem eigenen Thread, den `WorkerPdfReader` jederzeit beenden kann. Importiert nichts aus dem
 * Projekt, denn in Tests lädt Node die Datei direkt.
 */
const { data, maxPages, maxCharacters } = workerData as {
  data: Uint8Array;
  maxPages: number;
  maxCharacters: number;
};

/** Ein Scan trägt oft einen kurzen Stempel oder eine Seitenzahl als Text. Das reicht nicht für Zitate. */
const MIN_LETTERS = 50;

// Sonst lädt pdf.js seinen Worker zur Laufzeit nach und findet ihn im gebauten Server nicht.
// Der Schalter aus `patches/` lässt pdf.js nur die Text-Operatoren sammeln. Mit allen Pfaden reißen Karten
// und Pläne die Grenzen für Zeit und Speicher.
Object.assign(globalThis, { pdfjsWorker, pdfjsTextOperatorsOnly: true });

/**
 * Zählt alle Zeichen, die die Seite zeichnet, auch neben dem sichtbaren Bereich. `getTextContent` lässt die
 * weg, Google indexiert sie aber.
 */
async function countCharacters(page: PDFPageProxy) {
  const { fnArray, argsArray } = await page.getOperatorList();
  let characters = 0;
  fnArray.forEach((operator, index) => {
    if (operator !== OPS.showText) return;
    // Zahlen dazwischen sind Abstände.
    for (const glyph of argsArray[index][0] as ({ unicode: string } | number)[])
      if (typeof glyph === "object") characters += glyph.unicode.length;
  });
  return characters;
}

async function read() {
  const pdf = await getDocument({
    data,
    verbosity: 0,
    disableFontFace: true,
    useSystemFonts: false,
    // Für den Text braucht es keine Bilder. Sie zu entpacken kostet nur Zeit und Speicher.
    maxImageSize: 1,
    // Ohne diese Tabellen liefern viele japanische, chinesische und koreanische PDFs keinen Text.
    // Ein Pfad ab dem Projekt, den `next.config.ts` mit ins Server-Bundle nimmt.
    cMapUrl: `${process.cwd()}/node_modules/pdfjs-dist/cmaps/`,
    cMapPacked: true,
  }).promise;
  const pageCount = pdf.numPages;
  if (pageCount > maxPages) return { pageCount, hasText: false };

  let hasText = false;
  let characters = 0;
  for (let number = 1; number <= pageCount; number++) {
    const page = await pdf.getPage(number);
    characters += await countCharacters(page);
    if (characters > maxCharacters) return { error: "too_complex" };
    // Eine Seite mit Text genügt.
    if (!hasText) {
      const { items } = await page.getTextContent();
      const text = items
        .map((item) => ("str" in item ? item.str : ""))
        .join("");
      hasText = text.replace(/[^\p{L}\p{N}]/gu, "").length >= MIN_LETTERS;
    }
    page.cleanup();
  }
  return { pageCount, hasText };
}

parentPort?.postMessage(
  await read().catch((error: Error) => ({
    error:
      error.name === "PasswordException" ? "password_protected" : "damaged",
  })),
);
