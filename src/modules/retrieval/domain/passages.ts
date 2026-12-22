/** Ein Stück Text von einer Seite. Ein Zitat zeigt immer auf genau einen Abschnitt. */
export type Passage = {
  /** Seite des PDFs ab 1. */
  page: number;
  /** Eine Zeile ohne Umbrüche. */
  text: string;
};

/** Ein Abschnitt aus einer durchsuchten Datei. */
export type RankedPassage = Passage & {
  sourceId: string;
  /** Der wievielte Abschnitt der Datei, gezählt ab 0. */
  position: number;
  /** Abstand zur Frage. Je kleiner, desto besser passt er. */
  distance: number;
};

/**
 * So lang wird ein Abschnitt etwa, in Bytes (UTF-8). Ein ganzer Gedanke passt hinein, und ein Zitat bleibt
 * überschaubar. Bytes statt Zeichen, weil der Platz in der Datenbank begrenzt ist: Ein japanisches Zeichen
 * braucht drei.
 */
const LENGTH = 900;
/** Bis hierhin wird nicht mehr geteilt, sonst blieben winzige Reste. */
const MAX_LENGTH = 1_100;
const MIN_LENGTH = 400;

/** Zerlegt die Seiten einer Datei. Kein Abschnitt reicht über eine Seite hinaus, so stimmt sie im Zitat immer. */
export function splitPages(pages: string[]): Passage[] {
  return pages.flatMap((raw, index) => {
    const parts: Passage[] = [];
    // Das Zeichen NUL kann Postgres nicht speichern.
    let rest = raw
      .toWellFormed()
      .replace(/[\0\s]+/g, " ")
      .trim();
    while (unitsWithin(rest, MAX_LENGTH) < rest.length) {
      const end = endOfSentence(rest);
      parts.push({ page: index + 1, text: rest.slice(0, end).trim() });
      rest = rest.slice(end).trim();
    }
    if (rest) parts.push({ page: index + 1, text: rest });
    return parts;
  });
}

/** Am liebsten nach einem Satz, sonst nach einem Wort, zur Not mittendrin. */
function endOfSentence(text: string): number {
  const length = unitsWithin(text, LENGTH);
  const minLength = unitsWithin(text, MIN_LENGTH);
  for (const separator of [". ", " "]) {
    const at = text.lastIndexOf(separator, length);
    if (at >= minLength) return at + 1;
  }
  return length;
}

/** So viele Zeichen vom Anfang passen in `bytes`. Ein Emoji wird dabei nie zerschnitten. */
function unitsWithin(text: string, bytes: number): number {
  return new TextEncoder().encodeInto(text, new Uint8Array(bytes)).read;
}

/**
 * So viel Text bekommt das Modell pro Frage, rund 7.500 Tokens oder 30 Abschnitte. Mehr fand in der Messung
 * keine weitere Stelle und macht jede Frage teurer (ADR 001).
 */
const MAX_SELECTED = 27_000;
/** Ab so vielen Dateien geht ihr Anfang nur noch gekürzt mit, sonst bliebe kein Platz für die besten Stellen. */
const MANY_FILES = 8;
const SHORT_START = 300;
/** So viele ihrer besten Abschnitte bekommt jede Datei sicher, solange es wenige Dateien sind. */
const PER_FILE = 4;
/** Die besten Treffer überhaupt. Sie kommen zuerst, damit sie nie am Platz scheitern. */
const FIRST = 3;

/**
 * Was das Modell zu lesen bekommt, in der Reihenfolge der Dateien. Passt alles hinein, dann alles. Sonst aus
 * jeder Datei der Anfang, denn dort steht, was sie ist, und dazu die Abschnitte, die am besten zur Frage
 * passen. Ohne den festen Anteil pro Datei gingen Fragen über mehrere Dateien leer aus: Die besten Stellen
 * kämen oft alle aus derselben.
 */
export function selectPassages(
  found: RankedPassage[],
  maxChars = MAX_SELECTED,
): RankedPassage[] {
  const best = found.toSorted((a, b) => a.distance - b.distance);
  const files = [...Map.groupBy(best, ({ sourceId }) => sourceId).values()];
  const many = files.length > MANY_FILES;
  const starts = files.flatMap((passages) =>
    passages.filter(({ position }) => position === 0),
  );
  const inTurn = Array.from({ length: PER_FILE }, (_, place) =>
    files.flatMap((passages) => passages[place] ?? []),
  ).flat();

  const chosen = new Map<RankedPassage, RankedPassage>();
  let length = 0;
  /** Ein gekürzter Anfang, der auch gut zur Frage passt, wird später noch durch den ganzen ersetzt. */
  const add = (passage: RankedPassage, text = passage.text) => {
    const more = text.length - (chosen.get(passage)?.text.length ?? 0);
    if (more <= 0 || length + more > maxChars) return;
    chosen.set(passage, { ...passage, text });
    length += more;
  };
  const total = found.reduce((sum, { text }) => sum + text.length, 0);
  if (total > maxChars) {
    for (const passage of best.slice(0, FIRST)) add(passage);
    for (const passage of starts)
      add(passage, many ? beginning(passage.text) : passage.text);
    if (!many) for (const passage of inTurn) add(passage);
  }
  for (const passage of best) add(passage);

  return [...Map.groupBy(found, ({ sourceId }) => sourceId).values()].flatMap(
    (passages) =>
      passages
        .toSorted((a, b) => a.position - b.position)
        .flatMap((passage) => chosen.get(passage) ?? []),
  );
}

function beginning(text: string): string {
  if (text.length <= SHORT_START) return text;
  const space = text.lastIndexOf(" ", SHORT_START);
  // Nicht jede Schrift hat Leerzeichen.
  return text.slice(0, space > 0 ? space : SHORT_START).toWellFormed();
}
