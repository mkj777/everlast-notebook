import type { Passage, RankedPassage } from "../domain/passages";

export type { Passage, RankedPassage };

export type RetrievalFailure =
  /** Das Kontingent beim Anbieter ist erschöpft. */
  | "limit"
  /** Guthaben oder Ausgabenlimit beim Anbieter ist aufgebraucht. Das ändert nur der Betreiber. */
  | "unavailable"
  /** Die Datenbank oder dieser Nutzer hat keinen Platz für weitere Abschnitte. */
  | "full"
  | "timeout"
  | "failed";

export class RetrievalError extends Error {
  constructor(
    readonly failure: RetrievalFailure,
    options?: ErrorOptions,
  ) {
    super(`Suche: ${failure}`, options);
  }
}

/** Übersetzt Text in Vektoren, die seine Bedeutung tragen. Wirft bei Fehlern `RetrievalError`. */
export interface Embedder {
  /** Der Dateiname hilft bei Fragen, die eine Datei beim Namen nennen. */
  embedPassages(filename: string, texts: string[]): Promise<number[][]>;
  embedQuestions(texts: string[]): Promise<number[][]>;
}

export type EmbeddedPassage = Passage & { embedding: number[] };

/** Abschnitte mit den Rechten des angemeldeten Nutzers. Fremde findet er nicht. */
export interface OwnPassages {
  /** Welche dieser Quellen Abschnitte haben. */
  indexed(sourceIds: string[]): Promise<Set<string>>;
  /**
   * Die besten Abschnitte aus allen Quellen, dazu von jeder der Anfang und ihre besten. Bei mehreren Fragen
   * zählt die, zu der ein Abschnitt am besten passt.
   */
  search(sourceIds: string[], questions: number[][]): Promise<RankedPassage[]>;
}

/** Mit den Rechten des Servers. */
export interface PassageRecords {
  /** Passen noch so viele Abschnitte zu dieser Quelle hinein? */
  hasRoom(sourceId: string, count: number): Promise<boolean>;
  /** Ersetzt nichts: Hat die Quelle schon Abschnitte oder gibt es sie nicht mehr, passiert nichts. */
  save(sourceId: string, passages: EmbeddedPassage[]): Promise<void>;
}

/**
 * Die Stores aus der Zeit mit Gemini File Search (ADR 001). Neue entstehen nicht, aber was ein Nutzer löscht,
 * verschwindet auch dort. Was schon fehlt, stört dabei nicht.
 */
export interface OldStores {
  /** Der Store eines Notebooks, falls es noch einen hat. */
  find(notebookId: string): Promise<string | null>;
  deleteStore(name: string): Promise<void>;
  deleteDocument(name: string): Promise<void>;
}
