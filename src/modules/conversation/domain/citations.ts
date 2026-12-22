import type { Answer, Citation } from "./exchange";
import { storable } from "./question";

/** Ein Zitat, wie es vom Anbieter kommt. Nichts davon ist geprüft. */
export type FoundCitation = {
  sourceId: string | null;
  page: number | null;
  quotedText: string;
  /** Der Teil der Antwort, den es belegt, in Zeichen. */
  start: number;
  end: number;
};

/**
 * Macht aus dem Text des Modells eine Antwort. Es bleiben nur Zitate auf bereite Quellen des Notebooks.
 * Bleibt keins übrig, gibt es keine Antwort: Unbelegtes zeigt die App nicht.
 *
 * `readySources` ordnet jeder ID ihren Dateinamen zu.
 */
export function citeAnswer(
  found: { text: string; citations: FoundCitation[] },
  readySources: ReadonlyMap<string, string>,
): Answer {
  const raw = storable(found.text).trimEnd();
  const plain = (text: string) => named(withoutMarkdown(text), readySources);
  const text = plain(raw);
  const citations: Citation[] = [];

  for (const cited of found.citations.toSorted((a, b) => a.end - b.end)) {
    const { sourceId, page, start, end } = cited;
    const quotedText = storable(cited.quotedText).trim();
    if (!sourceId || !readySources.has(sourceId)) continue;
    if (page === null || !Number.isInteger(page) || page < 1 || !quotedText)
      continue;

    // Dieselbe Stelle kommt oft mehrfach und behält ihre Ziffer.
    let citation = citations.find(
      (known) =>
        known.sourceId === sourceId &&
        known.page === page &&
        known.quotedText === quotedText,
    );
    if (!citation) {
      citation = {
        sourceId,
        page,
        quotedText,
        excerpt: excerpt(quotedText, raw.slice(start, end)),
        positions: [],
      };
      citations.push(citation);
    }
    const position = afterSentence(text, plain(raw.slice(0, end)).length);
    if (!citation.positions.includes(position))
      citation.positions.push(position);
  }

  if (!text.trim() || citations.length === 0) return { kind: "no_match" };
  return { kind: "answer", text, citations };
}

/**
 * Das Modell gliedert mit Markdown. Zu sehen ist nur Text: Listen lesen sich auch so, Sternchen und Rauten
 * stören.
 */
const withoutMarkdown = (text: string) =>
  text
    .replaceAll("**", "")
    .replace(/^( *)\* +/gm, "$1- ")
    .replace(/^#+ +/gm, "");

/** Bei Google heißt eine Datei nach ihrer ID. Manchmal nennt das Modell sie so, meist als Zusatz in Klammern. */
function named(text: string, sources: ReadonlyMap<string, string>) {
  for (const [id, filename] of sources)
    text = text
      .replace(new RegExp(` ?[([]\`?${id}(\\.pdf)?\`?([)\\]]|$)`, "g"), "")
      .replace(new RegExp(`${id}(\\.pdf)?`, "g"), () => filename);
  return text;
}

/** Das Zitat endet vor dem Satzzeichen, die Ziffer gehört dahinter. */
function afterSentence(text: string, end: number): number {
  const before = text.slice(0, end).trimEnd().length;
  return before + /^[.,;:!?)"“»]*/.exec(text.slice(before))![0].length;
}

/** Text und Ziffern im Wechsel, so wie sie zu lesen sind. */
export function splitAtCitations(
  text: string,
  citations: Pick<Citation, "positions">[],
): (string | number)[] {
  const marks = citations
    .flatMap(({ positions }, index) =>
      positions.map((position) => ({ position, number: index + 1 })),
    )
    .sort((a, b) => a.position - b.position || a.number - b.number);
  const parts: (string | number)[] = [];
  let from = 0;
  for (const { position, number } of marks) {
    if (position > from) parts.push(text.slice(from, position));
    parts.push(number);
    from = Math.max(from, position);
  }
  if (from < text.length) parts.push(text.slice(from));
  return parts;
}

const sentences = new Intl.Segmenter("de", { granularity: "sentence" });

/** Wörter ab vier Buchstaben und alles mit Ziffern. „der“ und „und“ verbinden jeden Satz mit jedem. */
const keywords = (text: string) =>
  new Set(
    (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter(
      (word) => word.length > 3 || /\p{N}/u.test(word),
    ),
  );

/** Länger ist kaum ein Satz, eher eine Liste oder eine Überschrift, der die Satzzeichen fehlen. */
const LONG_SENTENCE = 300;
/** Vor einem Aufzählungszeichen, einem Absatz wie „(2)“ oder einem Eintrag wie „PR.AA-05:“. */
const NEXT_ENTRY = /\s(?=[•●○◦▪‣Οo] |\(\d{1,2}\) |[\p{L}\p{N}.-]*\p{N}: )/gu;

function* passages(quotedText: string) {
  for (const { segment } of sentences.segment(quotedText))
    if (segment.length <= LONG_SENTENCE) yield segment;
    else yield* segment.split(NEXT_ENTRY);
}

/**
 * Der zitierte Abschnitt beginnt oft mitten in einem anderen Absatz. Im Beleg soll aber der Satz stehen, der
 * die Antwort stützt: der mit den meisten gemeinsamen Wörtern, sonst der Anfang.
 */
function excerpt(quotedText: string, claim: string): string {
  const wanted = keywords(claim);
  let best = "";
  let most = -1;
  for (const passage of passages(quotedText)) {
    const shared = [...keywords(passage)].filter((word) => wanted.has(word));
    if (shared.length <= most) continue;
    most = shared.length;
    best = passage;
  }
  return best.trim();
}
