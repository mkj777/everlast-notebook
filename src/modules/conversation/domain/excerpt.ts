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

const MONTH = "(?:jan|feb|märz|apr|mai|jun|jul|aug|sep|okt|nov|dez)";
/** Ein Datum ist ein Wort. Als drei zöge es jede Aussage zur Überschrift „Protokoll vom 16. April 2026“. */
const WORD = new RegExp(
  String.raw`\d{1,2}\. ?${MONTH}\p{L}*(?: \d{4})?|\p{N}+(?:[.,]\p{N}+)*|[\p{L}\p{N}]+`,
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
 * Zahl.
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

const digitsOnly = (word: string) =>
  AMOUNT_WORD.test(word)
    ? word.replace(/[.,]00?$/, "").replace(/[.,]/g, "")
    : word;

const sentences = new Intl.Segmenter("de", { granularity: "sentence" });

/** Danach geht der Satz weiter, auch wenn es wie sein Ende aussieht. */
const ABBREVIATION =
  /(?<![\p{L}\p{N}])(?:Nr|Abs|Art|Pos|Ziff|Std|Stk|Str|Tel|Dr|Prof|z|B|d|ca|inkl|zzgl|vgl|No|Fig|al)\.\s*$/u;
const DAY = /(?<![\p{L}\p{N}])\d{1,2}\.\s*$/u;
const STARTS_WITH_MONTH = new RegExp(`^${MONTH}`, "iu");

/** „5. Versand“ */
const NUMBER = /(?<!\S)(\d{1,2})\. (?=(\p{Lu}\p{L}*))/gu;

const CURRENCY = String.raw`(?:€|EUR|Euro|CHF|USD|\$|%)`;
/** Eine Zahl mit Nachkommastellen, oft mit Währung. */
const AMOUNT = String.raw`\d+(?:[.,]\d+)+(?: ?${CURRENCY})?(?![\p{L}\p{N}])`;
/** Der nächste Betrag derselben Zeile. Dazwischen steht höchstens eine Einheit oder Menge: „12,90 Std 60,00 EUR“. */
const NEXT_CELL = String.raw` (?:(?:\p{L}{1,3}\.?|\d+|${CURRENCY}) ){0,3}${AMOUNT}`;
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
    ([, , word]) => !STARTS_WITH_MONTH.test(word!),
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
        (DAY.test(before) && STARTS_WITH_MONTH.test(segment)));
    if (goesOn) parts[parts.length - 1] += segment;
    else parts.push(segment);
  }
  return parts;
}
