/**
 * Die Stelle im zitierten Abschnitt, die eine Aussage belegt. Das Modell nennt nur den Abschnitt, rund 900
 * Zeichen. Gewählt wird der Satz oder die Tabellenzeile mit den meisten gemeinsamen Wörtern. Dabei gilt:
 *
 * - Ein Wort, das an mehreren Stellen steht, zählt nur anteilig: „Rechnung“ zeigt auf nichts Bestimmtes.
 * - Je näher ein Wort an der Ziffer steht, desto mehr zählt es, am Ende doppelt so viel wie am Anfang.
 * - Beträge zählen doppelt. Text in Anführungszeichen zählt zusätzlich, wenn er genau so dasteht.
 *
 * `null` ohne ein gemeinsames Wort: Jeder Satz wäre geraten.
 */
export function findExcerpt(quotedText: string, claim: string): string | null {
  const said = wordsOf(claim);
  const amounts = new Set(amountsOf(claim));
  const quotes = (claim.match(QUOTED) ?? []).map(wordsOf);
  const passages = splitPassages(quotedText).map((text) => {
    const words = wordsOf(text);
    const literal = quotes.filter((quote) => contains(words, quote));
    return { text, words: new Set(words), quotes: new Set(literal) };
  });

  let best = null;
  let most = 0;
  for (const { text, words, quotes } of passages) {
    let score = 0;
    for (const word of words) {
      const at = said.lastIndexOf(word);
      if (at < 0) continue;
      const places = passages.filter((one) => one.words.has(word)).length;
      const nearness = (at + 1) / said.length;
      score += ((amounts.has(word) ? 2 : 1) * (1 + nearness)) / places;
    }
    for (const quote of quotes) {
      const places = passages.filter((one) => one.quotes.has(quote)).length;
      score += (2 * quote.length) / places;
    }
    if (score <= most) continue;
    most = score;
    best = text;
  }
  return best;
}

const QUOTED = /„[^„“”]+[“”]|“[^“”]+”|"[^"]+"|«[^«»]+»|»[^«»]+«/g;

const contains = (words: string[], quote: string[]) =>
  quote.length > 0 && ` ${words.join(" ")} `.includes(` ${quote.join(" ")} `);

/** Ganze Namen und Abkürzungen, sonst wären „Junior“ und „Mainz“ Monate. */
const MONTH = String.raw`(?:januar|january|jan|februar|february|feb|märz|april|apr|mai|juni|june|jun|juli|july|jul|august|aug|september|sept|sep|oktober|okt|november|nov|dezember|dez)(?!\p{L})`;
/** Ein Datum ist ein Wort. Als drei zöge es jede Aussage zur Überschrift „Protokoll vom 16. April 2026“. */
const WORD = new RegExp(
  String.raw`\d{1,2}\. ?${MONTH}(?: \d{4})?|\p{N}+(?:[.,]\p{N}+)*|[\p{L}\p{N}]+`,
  "gu",
);
/** Mit Komma oder Punkt, also „12,90“, „1.410“ und „1.410,00“. Hausnummern und Jahre gehören nicht dazu. */
const AMOUNT_WORD = /^(?=.*[.,])\d+(?:[.,]\d{3})*(?:[.,]\d\d?)?$/;

/** Verbinden wie „der“ und „und“ jeden Satz mit jedem. */
const FILLERS = new Set(
  `
    abs als and are art auf aus bei bis but can das dem den der des die ein for für has hat her his
    ich ihm ihn ihr ist its man mir mit nun nur our out per pro sie statt the uns und vom von vor was
    war wer who why wie wir you zum zur aber alle allem allen aller alles also auch beide beiden beim
    dabei dadurch dafür damit dann daran daraus darf dass dazu dein deine deinen denen denn deren
    dessen diese diesem diesen dieser dieses doch dort durch eine einem einen einer eines etwas gegen
    gibt habe haben hast hatte hier ihre ihrem ihren ihrer immer jede jedem jeden jeder jedes jedoch
    kann keine keinem keinen keiner können könnte mehr meine muss müssen nach nicht noch oder ohne
    sehr sein seine seinem seinen seiner sich sind soll sollen sollte sowie über unter viel wann warum
    weil welche welchen welcher welches wenn werden wird wurde wurden zudem zwischen about been both
    from have into more must not only should such than that their them there these they this those
    what when where which will with would your
  `.match(/\S+/g),
);

/**
 * Wörter ab drei Buchstaben und alle Zahlen, ohne Füllwörter. „1.410,00“, „1,410“ und „1410“ sind dieselbe
 * Zahl, „3,5“ und „35“ nicht.
 */
const wordsOf = (text: string): string[] =>
  (text.toLowerCase().match(WORD) ?? [])
    .filter((word) => word.length > 2 || /\p{N}/u.test(word))
    .filter((word) => !FILLERS.has(word))
    .map(digitsOnly);

const amountsOf = (text: string): string[] =>
  (text.match(WORD) ?? [])
    .filter((word) => AMOUNT_WORD.test(word))
    .map(digitsOnly);

/** Ohne Tausendertrennzeichen und Nullen am Ende, die Nachkommastellen hinter einem Punkt. */
const digitsOnly = (word: string) =>
  AMOUNT_WORD.test(word)
    ? word
        .replace(/[.,](?=\d{3}(?!\d))/g, "")
        .replace(",", ".")
        .replace(/\.0+$|(\.\d)0$/, "$1")
    : word;

const sentences = new Intl.Segmenter("de", { granularity: "sentence" });

/** Danach geht der Satz weiter, auch wenn es wie sein Ende aussieht. */
const ABBREVIATION =
  /(?<![\p{L}\p{N}])(?:Nr|Abs|Art|Pos|Ziff|Std|Stk|Str|Tel|Dr|Prof|z|B|d|ca|inkl|zzgl|vgl|No|Fig|al)\.\s*$/u;
const DAY = /(?<![\p{L}\p{N}])\d{1,2}\.\s*$/u;
const STARTS_WITH_MONTH = new RegExp(`^${MONTH}`, "iu");

/** Nach diesen Wörtern zählt eine Zahl mit Punkt nur durch: „im 1. Quartal“. */
const ARTICLE = String.raw`(?<!\p{L})(?:im|in|am|der|die|das|den|dem|des|vom|von|zum|zur|beim|seit)\s`;
const AFTER_ARTICLE = new RegExp(`${ARTICLE}$`, "iu");
const ORDINAL = new RegExp(String.raw`${ARTICLE}\d{1,2}\.\s*$`, "iu");

/** „5. Versand“ */
const NUMBER = /(?<!\S)(\d{1,2})\. (?=(\p{Lu}\p{L}*))/gu;

const CURRENCY = String.raw`(?:€|EUR|Euro|CHF|USD|\$|%)`;
/** Eine Zahl mit Nachkommastellen, oft mit Währung. Ein Datum wie „01.05.2026“ ist keine. */
const AMOUNT = String.raw`(?<![\d.,])(?!\d{1,2}\.\d{1,2}\.)\d+(?:[.,]\d+)+(?: ?${CURRENCY})?(?![\p{L}\p{N}])`;
const UNIT = String.raw`(?:Std|h|Stk|St|Stück|Tg|Tage|x|×|mal|kg|g|t|km|m|m²|m³|l|Psch)`;
/** Der nächste Betrag derselben Zeile. Dazwischen steht höchstens eine Einheit oder Menge: „12,90 Std 60,00 EUR“. */
const NEXT_CELL = String.raw` (?:(?:${UNIT}\.?|\d+|${CURRENCY}) ){0,3}${AMOUNT}`;
/** Zwei Beträge hintereinander stehen nur in Tabellen. */
const ROW = new RegExp(AMOUNT + NEXT_CELL, "u");
const ROW_END = new RegExp(
  String.raw`(?<=${AMOUNT})(?!${NEXT_CELL}) (?!${CURRENCY})`,
  "gu",
);

/** Länger ist kaum ein Satz, eher eine Liste oder eine Überschrift, der die Satzzeichen fehlen. */
const LONG_SENTENCE = 300;
/** Vor einem Aufzählungszeichen, einem Absatz wie „(2)“ oder einem Eintrag wie „PR.AA-05:“. */
const NEXT_ENTRY = /\s(?=[•●○◦▪‣Οo] |\(\d{1,2}\) |[\p{L}\p{N}.-]*\p{N}: )/gu;

/** Teilt in Sätze, nummerierte Einträge und Tabellenzeilen. */
function splitPassages(text: string): string[] {
  return splitNumbered(text)
    .flatMap(splitSentences)
    .flatMap((part) => (ROW.test(part) ? part.split(ROW_END) : [part]))
    .flatMap((part) =>
      part.length > LONG_SENTENCE ? part.split(NEXT_ENTRY) : [part],
    )
    .map((part) => part.trim())
    .filter(Boolean);
}

/** Vor „1.“, „2.“, „3.“. Eine Zahl ohne Nachbarn ist keine Nummerierung. */
function splitNumbered(text: string): string[] {
  const numbers = [...text.matchAll(NUMBER)].filter(
    ({ 2: word, index }) =>
      !STARTS_WITH_MONTH.test(word!) &&
      !AFTER_ARTICLE.test(text.slice(Math.max(0, index - 8), index)),
  );
  const starts = numbers
    .filter(([, number], index) =>
      [numbers[index - 1]?.[1], numbers[index + 1]?.[1]].some(
        (other, after) => Number(other) === Number(number) + (after ? 1 : -1),
      ),
    )
    .map(({ index }) => index);
  return [0, ...starts].map((start, index) => text.slice(start, starts[index]));
}

function splitSentences(text: string): string[] {
  const parts: string[] = [];
  for (const { segment } of sentences.segment(text)) {
    const before = parts.at(-1);
    const goesOn =
      before !== undefined &&
      (ABBREVIATION.test(before) ||
        /^\d{1,2}\.\s*$/.test(before) ||
        ORDINAL.test(before) ||
        (DAY.test(before) && STARTS_WITH_MONTH.test(segment)));
    if (goesOn) parts[parts.length - 1] += segment;
    else parts.push(segment);
  }
  return parts;
}
