import { parentPort, workerData } from "node:worker_threads";
import {
  getDocument,
  OPS,
  type PDFDocumentProxy,
  type PDFPageProxy,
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
// Der Schalter aus `patches/` lässt pdf.js nur die Text-Operatoren sammeln. Mit allen Pfaden reißen Karten
// und Pläne die Grenzen für Zeit und Speicher.
Object.assign(globalThis, { pdfjsWorker, pdfjsTextOperatorsOnly: true });

async function read() {
  const pdf = await getDocument({
    data,
    verbosity: 0,
    disableFontFace: true,
    useSystemFonts: false,
    // Zum Zählen des Textes braucht es keine Bilder.
    maxImageSize: 0,
    // Ohne diese Tabellen liefern viele japanische, chinesische und koreanische PDFs keinen Text.
    // Ein Pfad ab dem Projekt, den `next.config.ts` mit ins Server-Bundle nimmt.
    cMapUrl: `${process.cwd()}/node_modules/pdfjs-dist/cmaps/`,
    cMapPacked: true,
  }).promise;
  const pageCount = pdf.numPages;
  if (pageCount > maxPages) return { pageCount, hasText: false, pages: [] };

  // Eine Seite mit Text genügt, gelesen werden trotzdem alle: Auf jeder kann eine Bombe stecken, und nach
  // dieser Prüfung öffnen Google und der Browser die Datei.
  let hasText = false;
  let chars = 0;
  const pages: string[] = [];
  let broken: unknown;
  for (let number = 1; number <= pageCount; number++) {
    const { text, drawn } = await readPage(pdf, number).catch(
      (error: unknown) => {
        broken ??= error;
        return { text: "", drawn: 0 };
      },
    );
    // Der Text kann länger sein als das Gezeichnete: `getTextContent` normalisiert Unicode, und aus einem
    // Zeichen werden bis zu 18. An Google geht der Text, deshalb zählt, was größer ist. Er zählt in Bytes, denn
    // danach richtet sich, wie viele Abschnitte daraus werden (`splitPages`).
    const counted = Math.max(drawn, Buffer.byteLength(text));
    chars += counted;
    if (counted > MAX_CHARS_PER_PAGE || chars > maxChars)
      return { error: "too_complex" };
    pages.push(text);
    hasText ||= text.replace(/[^\p{L}\p{N}]/gu, "").length >= MIN_LETTERS;
  }
  // Eine kaputte Seite stört nicht, solange andere lesbar sind.
  if (!hasText && broken) throw broken;
  return { pageCount, hasText, pages };
}

async function readPage(pdf: PDFDocumentProxy, number: number) {
  const page = await pdf.getPage(number);
  const { items } = await page.getTextContent();
  const drawn = await countDrawn(page);
  page.cleanup();
  return {
    text: items
      .map((item) =>
        "str" in item ? item.str + (item.hasEOL ? "\n" : "") : "",
      )
      .join(""),
    drawn,
  };
}

/**
 * Zählt alle Zeichen, die die Seite zeichnet. `getTextContent` lässt Text neben dem sichtbaren Bereich weg,
 * Google indexiert ihn aber mitunter, und das kostet.
 */
async function countDrawn(page: PDFPageProxy) {
  const { fnArray, argsArray } = await page.getOperatorList();
  let drawn = 0;
  fnArray.forEach((operator, index) => {
    if (operator !== OPS.showText) return;
    // Zahlen dazwischen sind Abstände.
    for (const glyph of argsArray[index][0] as ({ unicode: string } | number)[])
      if (typeof glyph === "object") drawn += glyph.unicode.length;
  });
  return drawn;
}

parentPort?.postMessage(
  await read().catch((error: Error) => ({
    error:
      error.name === "PasswordException" ? "password_protected" : "damaged",
  })),
);
