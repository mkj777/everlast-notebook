import type { Citation } from "./exchange";

/** Der Text einer PDF-Seite, in den Stücken, in denen pdf.js ihn liefert. */
export type PageText = { page: number; items: string[] };

/** Ein markierter Teil: die Zeichen `start` bis `end` im Stück `item` einer Seite. */
export type TextRange = {
  page: number;
  item: number;
  start: number;
  end: number;
};

/** So viele Zeichen müssen gleich sein, damit etwas als Treffer zählt. */
const SEED = 8;
/** Weiter weg vom erwarteten Platz ist ein kurzer Treffer Zufall. */
const NEAR = 300;
/** Zeichen für Zeichen geprüft: `[…]*$` bräuchte bei langen Punktreihen quadratisch viel Zeit. */
const PUNCTUATION = /[^\p{L}\p{N}\s]/u;
/** Ist weniger vom Satz zu finden, wäre die Markierung geraten. */
const MIN_FOUND = 0.6;

/**
 * Wo der belegende Satz auf den Seiten steht, `null`, wenn er nicht sicher zu finden ist.
 *
 * Die Suche liest PDFs anders als pdf.js: Leerzeichen, Trennstriche und Aufzählungszeichen weichen ab,
 * Tabellen kommen mit `|`, und zwischen zwei Seiten steht eine Fußzeile. Verglichen werden deshalb nur
 * Buchstaben und Ziffern, und zwar der ganze Abschnitt in möglichst langen gleichen Stücken. Kommt der Satz
 * mehrmals vor, entscheidet so sein Umfeld.
 */
export function locateCitation(
  { quotedText, excerpt }: Pick<Citation, "quotedText" | "excerpt">,
  pages: PageText[],
): TextRange[] | null {
  const at = quotedText.indexOf(excerpt);
  const quote = fold(at < 0 ? excerpt : quotedText);
  const from = at < 0 ? 0 : fold(quotedText.slice(0, at)).text.length;
  const to = from + fold(excerpt).text.length;
  if (from === to) return null;

  const all = foldPages(pages);
  const parts = align(quote.text, all.text)
    .map(({ quoted, found, length }) => {
      const start = Math.max(quoted, from);
      const end = Math.min(quoted + length, to);
      return { start, end, shift: found - quoted };
    })
    .filter(({ start, end }) => start < end);
  const place = middle(parts);
  const near = parts.filter(({ shift }) => Math.abs(shift - place) <= NEAR);
  const covered = near.reduce((sum, { start, end }) => sum + end - start, 0);
  if (covered < (to - from) * MIN_FOUND) return null;

  return toRanges(joined(near), all, pages);
}

/** Nur Buchstaben und Ziffern, klein und ohne Akzente. `at` nennt zu jedem Zeichen seinen Platz im Original. */
function fold(original: string): { text: string; at: number[] } {
  let text = "";
  const at: number[] = [];
  let index = 0;
  for (const char of original) {
    // NFKD zerlegt Ligaturen und Umlaute. So ist es egal, ob „ü“ aus einem oder zwei Zeichen besteht.
    const plain = char
      .normalize("NFKD")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]/gu, "");
    text += plain;
    for (let i = 0; i < plain.length; i++) at.push(index);
    index += char.length;
  }
  return { text, at };
}

type Folded = { text: string; places: { page: number; item: number }[] } & {
  at: number[];
};

/** Alle Seiten hintereinander, denn ein Satz kann auf der nächsten weitergehen. */
function foldPages(pages: PageText[]): Folded {
  const all: Folded = { text: "", places: [], at: [] };
  for (const [page, { items }] of pages.entries())
    for (const [item, original] of items.entries()) {
      const { text, at } = fold(original);
      all.text += text;
      const place = { page, item };
      for (const index of at) {
        all.places.push(place);
        all.at.push(index);
      }
    }
  return all;
}

type Match = { quoted: number; found: number; length: number };

/** Gleiche Stücke von `quote` und `text`, der Reihe nach das jeweils längste. */
function align(quote: string, text: string): Match[] {
  const seeds = new Map<string, number[]>();
  for (let i = 0; i + SEED <= text.length; i++) {
    const seed = text.slice(i, i + SEED);
    const known = seeds.get(seed);
    if (known) known.push(i);
    else seeds.set(seed, [i]);
  }

  const matches: Match[] = [];
  let quoted = 0;
  let shift: number | undefined;
  while (quoted + SEED <= quote.length) {
    let best: Match | undefined;
    let most = 0;
    for (const found of seeds.get(quote.slice(quoted, quoted + SEED)) ?? []) {
      let length = SEED;
      while (
        quoted + length < quote.length &&
        quote[quoted + length] === text[found + length]
      )
        length++;
      // Wo der Text bis hierhin stand, geht er meistens weiter.
      const near =
        shift !== undefined && Math.abs(found - quoted - shift) <= NEAR;
      const score = length + (near ? 4 * SEED : 0);
      if (score <= most) continue;
      most = score;
      best = { quoted, found, length };
    }
    if (best) {
      matches.push(best);
      shift = best.found - best.quoted;
    }
    quoted += best?.length ?? 1;
  }
  return matches;
}

type Part = { start: number; end: number; shift: number };

/** Der Versatz, bei dem die Hälfte des gefundenen Textes liegt. Einzelne Zufallstreffer ändern ihn nicht. */
function middle(parts: Part[]): number {
  const sorted = parts.toSorted((a, b) => a.shift - b.shift);
  let left = parts.reduce((sum, { start, end }) => sum + end - start, 0) / 2;
  for (const { start, end, shift } of sorted) {
    left -= end - start;
    if (left <= 0) return shift;
  }
  return 0;
}

/** Stellen im gefundenen Text. Fehlt dazwischen nur, was die Suche anders gelesen hat, ist es eine. */
function joined(parts: Part[]): { start: number; end: number }[] {
  const spans: { start: number; end: number }[] = [];
  let quotedEnd = 0;
  for (const { start, end, shift } of parts.toSorted(
    (a, b) => a.start + a.shift - (b.start + b.shift),
  )) {
    const last = spans.at(-1);
    const skipped = Math.max(0, start - quotedEnd);
    if (last && start + shift - last.end <= skipped + SEED)
      last.end = Math.max(last.end, end + shift);
    else spans.push({ start: start + shift, end: end + shift });
    quotedEnd = end;
  }
  return spans;
}

function toRanges(
  spans: { start: number; end: number }[],
  all: Folded,
  pages: PageText[],
): TextRange[] {
  const ranges: TextRange[] = [];
  for (const span of spans) {
    let place;
    for (let i = span.start; i < span.end; i++) {
      const at = all.at[i]!;
      if (all.places[i] !== place) {
        place = all.places[i]!;
        const { page } = pages[place.page]!;
        ranges.push({ page, item: place.item, start: at, end: at });
      }
      ranges.at(-1)!.end = at + 1;
    }
  }
  dropPageBreak(ranges, pages);
  // Satzzeichen am Rand gehören dazu.
  for (const range of ranges) {
    const text = pages.find(({ page }) => page === range.page)!.items[
      range.item
    ]!;
    // Ganze Zeichen: Die Hälfte eines Surrogatpaars sähe wie ein Satzzeichen aus.
    let before;
    while ((before = charBefore(text, range.start)) && PUNCTUATION.test(before))
      range.start -= before.length;
    while (range.end < text.length) {
      const after = String.fromCodePoint(text.codePointAt(range.end)!);
      if (!PUNCTUATION.test(after)) break;
      range.end += after.length;
    }
  }
  return ranges;
}

/** Das Zeichen, das vor `index` endet, auch wenn es aus zwei UTF-16-Einheiten besteht. */
function charBefore(text: string, index: number): string {
  const pair = text.slice(Math.max(0, index - 2), index);
  return pair.codePointAt(0)! > 0xffff ? pair : pair.slice(-1);
}

/** Geht der Satz auf der nächsten Seite weiter, zitiert die Suche die Fuß- und Kopfzeile dazwischen mit. */
function dropPageBreak(ranges: TextRange[], pages: PageText[]) {
  const split = ranges.findIndex(({ page }) => page !== ranges[0]?.page);
  if (split < 0) return;
  const words = (text: string) => fold(text).text.replace(/\p{N}/gu, "");
  /** Steht so auch auf der anderen Seite, bis auf die Seitenzahl. */
  const repeats = ({ page, item }: TextRange) => {
    const here = words(pages.find((one) => one.page === page)!.items[item]!);
    return pages.some(
      (other) =>
        other.page !== page && other.items.some((text) => words(text) === here),
    );
  };
  let from = split;
  while (from > 1 && repeats(ranges[from - 1]!)) from--;
  let to = split;
  while (to < ranges.length - 1 && repeats(ranges[to]!)) to++;
  ranges.splice(from, to - from);
}
