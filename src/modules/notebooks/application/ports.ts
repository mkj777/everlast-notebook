import type { Notebook } from "../domain/notebook";

/** Ein Notebook, wie es in der Datenbank steht. */
export type ListedNotebook = Notebook & {
  changedAt: Date;
  /** Die älteste zuerst. */
  sources: { id: string; ready: boolean; createdAt: Date }[];
  lastQuestion: { text: string; askedAt: Date } | null;
};

/** Notebooks mit den Rechten des angemeldeten Nutzers. Fremde und erfundene gibt es hier nicht. */
export interface OwnNotebooks {
  find(notebookId: string): Promise<Notebook | null>;
  list(): Promise<ListedNotebook[]>;
  /** Gibt die ID zurück. */
  create(title: string): Promise<string>;
  /** `false`, wenn es das Notebook für diesen Nutzer nicht gibt. */
  rename(notebookId: string, title: string): Promise<boolean>;
}

/** Mit den Rechten des Servers, denn Nutzer dürfen Notebooks nicht selbst löschen. */
export interface NotebookRecords {
  /** Gibt die Pfade der Dateien zurück, die in diesem Moment noch zum Notebook gehörten. */
  remove(notebookId: string): Promise<string[]>;
}
