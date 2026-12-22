import type { Notebook } from "../domain/notebook";

/** Notebooks mit den Rechten des angemeldeten Nutzers. Fremde und erfundene gibt es hier nicht. */
export interface OwnNotebooks {
  find(notebookId: string): Promise<Notebook | null>;
}
