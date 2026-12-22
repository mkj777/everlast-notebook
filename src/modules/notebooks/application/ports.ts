import type { Notebook, NotebookSummary } from "../domain/notebook";

/** Notebooks mit den Rechten des angemeldeten Nutzers. Fremde und erfundene gibt es hier nicht. */
export interface OwnNotebooks {
  find(notebookId: string): Promise<Notebook | null>;
  list(): Promise<NotebookSummary[]>;
  /** Gibt die ID zurück. */
  create(title: string): Promise<string>;
  /** `false`, wenn es das Notebook für diesen Nutzer nicht gibt. */
  rename(notebookId: string, title: string): Promise<boolean>;
}

/** Mit den Rechten des Servers, denn Nutzer dürfen Notebooks nicht selbst löschen. */
export interface NotebookRecords {
  /** Gibt zurück, was in diesem Moment noch zum Notebook gehörte. */
  remove(
    notebookId: string,
  ): Promise<{ paths: string[]; store: string | null }>;
}
