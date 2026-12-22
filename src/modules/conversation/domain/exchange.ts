/** Warum es zu einer Frage keine Antwort gibt. Steht so in der Datenbank. */
export type AnswerError =
  /** Das Kontingent beim Anbieter ist erschöpft. */
  | "limit"
  /** Der Anbieter nimmt gerade keine Anfragen an. */
  | "overloaded"
  /** Guthaben oder Ausgabenlimit beim Anbieter ist aufgebraucht. Das ändert nur der Betreiber. */
  | "unavailable"
  | "timeout"
  | "failed"
  /** Der Server hat die Antwort nicht zu Ende gebracht. */
  | "interrupted";

/** Eine geprüfte Stelle in einer Quelle. Ihre Ziffer ist der Platz in der Liste, gezählt ab 1. */
export type Citation = {
  sourceId: string;
  /** Seite des PDFs ab 1, auf der `quotedText` beginnt. */
  page: number;
  /** Der ganze Abschnitt aus der Suche, rund 900 Zeichen. Mehrere Zitate können aus demselben stammen. */
  quotedText: string;
  /** Die Stelle daraus, die zur Aussage vor der Ziffer passt: ein Satz, eine Tabellenzeile oder alles. */
  excerpt: string;
  /** Hinter welchen Zeichen der Antwort die Ziffer steht. */
  positions: number[];
};

export type Answer =
  | { kind: "answer"; text: string; citations: Citation[] }
  /** In den Quellen steht nichts dazu. */
  | { kind: "no_match" }
  | { kind: "error"; error: AnswerError };

export type Exchange = {
  id: number;
  question: string;
  /** `null`, solange der Server daran arbeitet. */
  answer: Answer | null;
};

/** Länger als `maxDuration` der Route. Danach arbeitet sicher niemand mehr an der Antwort. */
export const SECONDS_PER_ANSWER = 75;

/**
 * Was wirklich los ist. Stirbt der Server mitten in der Antwort, kann niemand mehr einen Fehler eintragen.
 * Er ergibt sich beim Lesen aus der Zeit, wie bei den Quellen.
 */
export function currentAnswer(
  { answer, askedAt }: { answer: Answer | null; askedAt: Date | null },
  now: Date,
): Answer | null {
  if (answer) return answer;
  const running =
    askedAt && now.getTime() - askedAt.getTime() < SECONDS_PER_ANSWER * 1000;
  return running ? null : { kind: "error", error: "interrupted" };
}
