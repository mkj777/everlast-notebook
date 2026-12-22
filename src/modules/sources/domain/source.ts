import type { SummaryState } from "./summary";

/** Warum eine Quelle fehlgeschlagen ist. Steht so in der Datenbank. */
export type SourceError =
  | "not_pdf"
  | "damaged"
  | "password_protected"
  | "no_text"
  | "too_large"
  | "too_many_pages"
  /** Das Lesen kostet zu viel Zeit oder Speicher. */
  | "too_complex"
  /** Die Datei kam nie vollständig an. */
  | "upload_aborted"
  /** Der Server hat die Verarbeitung nicht zu Ende gebracht. */
  | "interrupted"
  | "import_limit"
  | "import_unavailable"
  /** Für weitere Abschnitte ist kein Platz, in der Datenbank oder für diesen Nutzer. */
  | "import_full"
  | "import_timeout"
  | "import_failed";

/** Hier liegt es nicht an der Datei. Sie bleibt liegen, und die Verarbeitung lässt sich wiederholen. */
const RETRYABLE: readonly SourceError[] = [
  "interrupted",
  "import_limit",
  "import_unavailable",
  "import_full",
  "import_timeout",
  "import_failed",
];

export const canRetry = (error: SourceError) => RETRYABLE.includes(error);

export type SourceState =
  | { status: "uploading" | "processing" | "ready" }
  | { status: "failed"; error: SourceError };

export type Source = {
  id: string;
  filename: string;
  pageCount: number | null;
  state: SourceState;
  summary: SummaryState;
};

/** Nach dieser Zeit ohne Datei gilt ein Upload als abgebrochen. 20 MB brauchen so nur 0,2 Mbit/s. */
const UPLOAD_MS = 15 * 60_000;
/** Länger als die 300 s, nach denen Vercel eine Funktion beendet. Danach arbeitet sicher niemand mehr daran. */
const PROCESSING_MS = 6 * 60_000;

/**
 * Was wirklich los ist. Stirbt der Browser oder der Server, kann niemand mehr den Status ändern. Statt ihn
 * mit einem Cronjob nachzuziehen, ergibt er sich beim Lesen aus der Zeit.
 */
export function currentState(
  recorded: {
    state: SourceState;
    createdAt: Date;
    processingStartedAt: Date | null;
  },
  now: Date,
): SourceState {
  const { state, createdAt, processingStartedAt } = recorded;
  const since = (start: Date) => now.getTime() - start.getTime();
  if (state.status === "uploading" && since(createdAt) > UPLOAD_MS)
    return { status: "failed", error: "upload_aborted" };
  if (
    state.status === "processing" &&
    (!processingStartedAt || since(processingStartedAt) > PROCESSING_MS)
  )
    return { status: "failed", error: "interrupted" };
  return state;
}
