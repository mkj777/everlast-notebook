import type { NotebookIndex } from "@/modules/retrieval/application/notebook-index";
import type { OwnSources, SourceFiles, SourceRecords } from "./ports";

type Deps = { own: OwnSources; files: SourceFiles; index: NotebookIndex };

/**
 * Löscht eine Quelle überall. Die Zeile in der Datenbank kommt zuletzt: Scheitert ein Schritt davor, sieht
 * der Nutzer die Quelle noch und kann es wiederholen. `false`, wenn es sie für ihn nicht gibt.
 */
export async function removeSource(
  sourceId: string,
  { own, files, index, records }: Deps & { records: SourceRecords },
): Promise<boolean> {
  const source = await own.find(sourceId);
  if (!source) return false;
  await index.remove({ ...source, sourceId });
  await files.remove([source.path]);
  await records.remove(sourceId);
  if (source.document) return true;
  // Bis eben können noch ein Upload und ein Import fertig geworden sein. Ab jetzt nimmt der Storage nichts
  // mehr an, und ein laufender Import räumt selbst auf.
  await files.remove([source.path]);
  await index.remove({ ...source, sourceId });
  return true;
}

/**
 * Räumt vor dem Löschen eines Notebooks auf: seinen Store bei Google und alle Dateien. Danach löscht der
 * Aufrufer die Zeile des Notebooks, und damit verschwinden auch seine Quellen und Nachrichten. `false`, wenn
 * es das Notebook für diesen Nutzer nicht gibt. Dann darf er auch die Zeile nicht löschen.
 */
export async function removeNotebookContents(
  notebookId: string,
  { own, files, index }: Deps,
): Promise<boolean> {
  if (!(await own.ownsNotebook(notebookId))) return false;
  const sources = await own.list(notebookId);
  await index.removeNotebook(notebookId);
  await files.remove(sources.map((source) => source.path));
  return true;
}
