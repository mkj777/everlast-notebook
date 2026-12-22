import { readFile } from "node:fs/promises";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const normalize = (text: string) =>
  text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");

/**
 * Der Text aus dem Textlayer von pdf.js: `pages` je Seite zum Vergleichen, `text` am Stück wie in
 * `pdf-worker.ts`, für die Zusammenfassung.
 */
export async function readPdf(
  file: string,
): Promise<{ pages: string[]; text: string }> {
  const pdf = await getDocument({
    data: new Uint8Array(await readFile(file)),
    verbosity: 0,
  }).promise;
  const pages: string[] = [];
  const texts: string[] = [];
  for (let number = 1; number <= pdf.numPages; number++) {
    const { items } = await (await pdf.getPage(number)).getTextContent();
    pages.push(
      normalize(items.map((item) => ("str" in item ? item.str : "")).join(" ")),
    );
    texts.push(
      items
        .map((item) =>
          "str" in item ? item.str + (item.hasEOL ? "\n" : "") : "",
        )
        .join(""),
    );
  }
  return { pages, text: texts.join("\n\n") };
}

/**
 * Wo der zitierte Text wirklich steht. `page_number` ist die Seite, auf der der Abschnitt beginnt,
 * er kann aber auf die Folgeseite reichen.
 * `found`: Anteil des Textes (0 bis 1), der auf diesen Seiten steht, verglichen in Fenstern von 40 Zeichen.
 */
export function locate(
  cited: string,
  page: number,
  pages: string[],
): { spillsOver: boolean; found: number } {
  const text = normalize(cited);
  const first = pages[page - 1] ?? "";
  const next = pages[page] ?? "";
  const windows: string[] = [];
  for (let i = 0; i === 0 || i + 40 <= text.length; i += 20)
    windows.push(text.slice(i, i + 40));
  // Nur das Ende zu prüfen reicht nicht: Es kann zufällig auch auf der ersten Seite stehen.
  const end = text.slice(-30);
  const onlyNext = windows.filter(
    (window) => !first.includes(window) && next.includes(window),
  );
  const spillsOver =
    onlyNext.length >= 2 || (!first.includes(end) && next.includes(end));
  const hits = windows.filter(
    (window) => first.includes(window) || (spillsOver && next.includes(window)),
  );
  return { spillsOver, found: hits.length / windows.length };
}
