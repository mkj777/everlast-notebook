import type { SourceError, SourceState } from "../domain/source";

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
  /** Name des Dokuments im Suchindex, sobald es importiert ist. */
  document: string | null;
};

export type UploadRefusal =
  | "notebook_not_found"
  | "too_large"
  | "too_many_uploads"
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
  markReady(
    sourceId: string,
    result: { pageCount: number; document: string },
  ): Promise<boolean>;
  markFailed(
    sourceId: string,
    from: "uploading" | "processing",
    error: SourceError,
  ): Promise<boolean>;
  remove(sourceId: string): Promise<void>;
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
    limits: { maxPages: number; maxCharacters: number },
  ): Promise<
    | { pageCount: number; hasText: boolean }
    | { error: "damaged" | "password_protected" | "too_complex" }
  >;
}
