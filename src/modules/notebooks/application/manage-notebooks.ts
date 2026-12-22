import type { OldStores } from "@/modules/retrieval/application/ports";
import type {
  OwnSources,
  SourceFiles,
} from "@/modules/sources/application/ports";
import { removeNotebookContents } from "@/modules/sources/application/remove-sources";
import type { NotebookSummary } from "../domain/notebook";
import { DEFAULT_TITLE, parseTitle, type TitleError } from "../domain/title";
import type { NotebookRecords, OwnNotebooks } from "./ports";

/** Die zuletzt geänderten zuerst. */
export async function listNotebooks(
  own: OwnNotebooks,
): Promise<NotebookSummary[]> {
  return (await own.list()).sort(
    (a, b) => b.changedAt.getTime() - a.changedAt.getTime(),
  );
}

export function createNotebook(own: OwnNotebooks): Promise<string> {
  return own.create(DEFAULT_TITLE);
}

export async function renameNotebook(
  notebookId: string,
  rawTitle: string,
  own: OwnNotebooks,
): Promise<"ok" | "not_found" | TitleError> {
  const parsed = parseTitle(rawTitle);
  if ("error" in parsed) return parsed.error;
  return (await own.rename(notebookId, parsed.title)) ? "ok" : "not_found";
}

/**
 * Löscht zuerst die Dateien, dann die Zeile. Scheitert das Aufräumen, ist das Notebook noch da und der
 * Nutzer kann es wiederholen. `false`, wenn es das Notebook für ihn nicht gibt.
 */
export async function deleteNotebook(
  notebookId: string,
  deps: {
    records: NotebookRecords;
    sources: { own: OwnSources; files: SourceFiles; oldStores: OldStores };
  },
): Promise<boolean> {
  if (!(await removeNotebookContents(notebookId, deps.sources))) return false;
  const left = await deps.records.remove(notebookId);
  // Lief währenddessen ein Upload, kam nach dem Aufräumen noch eine Datei dazu. Ab jetzt nimmt der Storage
  // nichts mehr an, deshalb reicht ein zweites Mal.
  await deps.sources.files.remove(left).catch((error: unknown) => {
    console.error(`Reste von Notebook ${notebookId}`, error);
  });
  return true;
}
