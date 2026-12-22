import type { SourceError, SourceState } from "../domain/source";
import type { StoredSummary, Summary, TitledSummary } from "../domain/summary";

/** Eine Quelle mit allem, was der Server zum Verarbeiten und Löschen braucht. */
export type StoredSource = {
  id: string;
  notebookId: string;
  filename: string;
  pageCount: number | null;
  /** Wie in der Datenbank. Was davon noch stimmt, sagt `currentState`. */
  state: SourceState;
  createdAt: Date;
  processingStartedAt: Date | null;
  path: string;
  /** Name des Dokuments bei Gemini File Search. Haben nur Dateien aus der Zeit davor. */
  document: string | null;
};

export type UploadRefusal =
  | "notebook_not_found"
  | "too_large"
  | "too_many_uploads"
  | "notebook_full"
  | "user_storage_full"
  | "app_storage_full";

/**
 * Quellen mit den Rechten des angemeldeten Nutzers. Fremdes und Erfundenes gibt es hier nicht. Jeder
 * Anwendungsfall fragt zuerst hier, bevor er mit den Rechten des Servers etwas ändert.
 */
export interface OwnSources {
  ownsNotebook(notebookId: string): Promise<boolean>;
  list(notebookId: string): Promise<StoredSource[]>;
  find(sourceId: string): Promise<StoredSource | null>;
  add(source: {
    notebookId: string;
    filename: string;
    sizeBytes: number;
  }): Promise<StoredSource | UploadRefusal>;
}

/** Statuswechsel mit den Rechten des Servers. `false` heißt: Die Quelle ist inzwischen eine andere oder weg. */
export interface SourceRecords {
  /** Nur einer von mehreren gleichzeitigen Aufrufen gewinnt. */
  startProcessing(seen: StoredSource): Promise<boolean>;
  markReady(sourceId: string, pageCount: number): Promise<boolean>;
  markFailed(
    sourceId: string,
    from: "uploading" | "processing",
    error: SourceError,
  ): Promise<boolean>;
  remove(sourceId: string): Promise<void>;
  /** Die ältesten zuerst. */
  list(notebookId: string): Promise<StoredSource[]>;
}

/** Zusammenfassungen mit den Rechten des angemeldeten Nutzers, nach der ID ihrer Quelle. */
export interface OwnSummaries {
  list(notebookId: string): Promise<Map<string, StoredSummary>>;
}

/** Mit den Rechten des Servers. */
export interface SummaryRecords {
  /**
   * Von gleichzeitigen Aufrufen gewinnt einer. `false`, wenn es schon eine Zusammenfassung gibt, jemand
   * daran arbeitet, der letzte Fehler noch frisch ist oder die Quelle fehlt.
   */
  start(
    sourceId: string,
    abandonedBefore: { running: Date; failed: Date },
  ): Promise<boolean>;
  /** `null`: gescheitert. Gibt es die Quelle nicht mehr, passiert nichts. */
  finish(sourceId: string, summary: TitledSummary | null): Promise<void>;
  /** Der Titel, den die Zusammenfassung dieser Quelle vorschlägt. */
  findTitle(sourceId: string): Promise<string | null>;
}

/** Deckblätter mit den Rechten des angemeldeten Nutzers, nach der ID ihrer Quelle. */
export interface OwnCovers {
  /** Zu welchen Quellen es ein Bild gibt. */
  list(): Promise<Set<string>>;
  /** Bei welchen Quellen alle Versuche verbraucht sind, ohne dass ein Bild entstand. */
  listGivenUp(): Promise<Set<string>>;
  read(sourceId: string): Promise<Uint8Array<ArrayBuffer> | null>;
}

/** Mit den Rechten des Servers. */
export interface CoverRecords {
  /**
   * Von gleichzeitigen Aufrufen gewinnt einer. `false`, wenn es schon ein Bild gibt, jemand daran arbeitet,
   * es oft genug misslungen ist, der Platz fehlt oder die Quelle.
   */
  start(
    sourceId: string,
    limits: { maxAttempts: number; abandonedBefore: Date },
  ): Promise<boolean>;
  /** Nur nach `start` und nur einmal. */
  save(sourceId: string, image: Uint8Array): Promise<boolean>;
}

/** Fasst einen Text zusammen. Wirft, wenn es nicht klappt. */
export interface SummaryModel {
  /** `title` ist ein Vorschlag für den Titel des Notebooks. Nichts davon ist geprüft. */
  summarize(text: string): Promise<Summary & { title: string }>;
}

/** Die hochgeladenen Dateien. */
export interface SourceFiles {
  createUploadUrl(path: string): Promise<string>;
  /** Gilt nur kurz. Wer sie hat, kann die Datei bis dahin ohne Anmeldung lesen. */
  createDownloadUrl(path: string): Promise<string>;
  read(path: string): Promise<Blob | null>;
  /** Was schon fehlt, stört nicht. */
  remove(paths: string[]): Promise<void>;
}

/** Öffnet ein PDF. Es kommt von außen: Der Adapter begrenzt Zeit und Speicher. */
export interface PdfReader {
  read(
    pdf: Blob,
    limits: { maxPages: number; maxChars: number },
  ): Promise<
    /** `pages` ist der Text jeder Seite. */
    | { pageCount: number; hasText: boolean; pages: string[] }
    | { error: "damaged" | "password_protected" | "too_complex" }
  >;
}
