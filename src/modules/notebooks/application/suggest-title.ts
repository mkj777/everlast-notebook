import { DEFAULT_TITLE, parseTitle } from "../domain/title";

/** Mit den Rechten des Servers. */
export interface NotebookNames {
  /** Nur, wenn das Notebook noch nie einen Titel bekommen hat, weder vom Nutzer noch von hier. */
  nameOnce(notebookId: string, title: string): Promise<void>;
}

/** Gibt einem Notebook ohne Namen einen. Scheitert das, heißt es weiter „Unbenanntes Notebook“. */
export async function suggestTitle(
  notebookId: string,
  suggestion: string,
  names: NotebookNames,
): Promise<void> {
  const parsed = parseTitle(suggestion);
  if ("error" in parsed || parsed.title === DEFAULT_TITLE) return;
  try {
    await names.nameOnce(notebookId, parsed.title);
  } catch (error) {
    console.error(`Notebook ${notebookId}: kein Titel`, error);
  }
}
