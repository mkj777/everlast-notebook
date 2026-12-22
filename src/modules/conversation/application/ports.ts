import type { FoundCitation } from "../domain/citations";
import type { Turn } from "../domain/context";
import type { Answer, AnswerError, Exchange } from "../domain/exchange";

/** Der Verlauf mit den Rechten des angemeldeten Nutzers. Fremdes gibt es hier nicht. */
export interface OwnConversation {
  /** Die älteste Frage zuerst. */
  list(notebookId: string): Promise<Exchange[]>;
  /** Alles auf einmal. Der Zähler für das Fragen-Limit bleibt. */
  clear(notebookId: string): Promise<void>;
}

export type StartedQuestion = {
  id: number;
  userId: string;
  notebookId: string;
  question: string;
};

export type QuestionRefusal =
  /** Notebook oder Frage gibt es für diesen Nutzer nicht. */
  | "not_found"
  /** Im Notebook läuft noch eine Antwort. */
  | "busy"
  | "user_limit"
  | "app_limit";

/** Eine neue Frage, oder eine gestellte, deren Antwort gescheitert ist. */
export type QuestionInput = { question: string } | { retryOf: number };

/** Mit den Rechten des Servers. */
export interface QuestionRecords {
  /** Prüfen, zählen und speichern in einem Schritt. Von gleichzeitigen Aufrufen gewinnt einer. */
  start(
    input: { userId: string; notebookId: string } & QuestionInput,
  ): Promise<StartedQuestion | QuestionRefusal>;
  /** Hat die Frage schon eine Antwort oder gibt es sie nicht mehr, passiert nichts. */
  finish(question: StartedQuestion, answer: Answer): Promise<void>;
}

export class AnswerModelError extends Error {
  constructor(
    readonly failure: Exclude<AnswerError, "interrupted">,
    options?: ErrorOptions,
  ) {
    super(`Antwortmodell: ${failure}`, options);
  }
}

/** Sucht in einem Store und formuliert die Antwort. Wirft bei Fehlern `AnswerModelError`. */
export interface AnswerModel {
  /** `null`, wenn in den Quellen nichts dazu steht. */
  answer(input: {
    store: string;
    /** Nur in diesen Quellen suchen. */
    sourceIds: string[];
    /** Worum es in den Dateien geht, aus `overviewOf`. Nur zur Orientierung, nie ein Beleg. */
    overview: string;
    /** Der Verlauf aus `contextOf`, die Frage zuletzt. */
    turns: Turn[];
  }): Promise<{ text: string; citations: FoundCitation[] } | null>;
}
