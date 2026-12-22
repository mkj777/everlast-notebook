import type { NotebookIndex } from "@/modules/retrieval/application/notebook-index";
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
 * Löscht zuerst Dateien und Store, dann die Zeile. Scheitert das Aufräumen, ist das Notebook noch da und der
 * Nutzer kann es wiederholen. `false`, wenn es das Notebook für ihn nicht gibt.
 */
export async function deleteNotebook(
  notebookId: string,
  deps: {
    records: NotebookRecords;
    sources: { own: OwnSources; files: SourceFiles; index: NotebookIndex };
  },
): Promise<boolean> {
  if (!(await removeNotebookContents(notebookId, deps.sources))) return false;
  const left = await deps.records.remove(notebookId);
  // Lief währenddessen ein Upload, kamen nach dem Aufräumen noch eine Datei oder ein Store dazu. Ab jetzt
  // nimmt die Datenbank nichts mehr an, deshalb reicht ein zweites Mal.
  const { files, index } = deps.sources;
  const swept = await Promise.allSettled([
    files.remove(left.paths),
    left.store && index.removeStore(left.store),
  ]);
  for (const result of swept)
    if (result.status === "rejected")
      console.error(`Reste von Notebook ${notebookId}`, result.reason);
  return true;
}
