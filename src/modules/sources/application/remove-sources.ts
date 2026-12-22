import type { OldStores } from "@/modules/retrieval/application/ports";
import type { OwnSources, SourceFiles, SourceRecords } from "./ports";

type Deps = { own: OwnSources; files: SourceFiles; oldStores: OldStores };

/**
 * Löscht eine Quelle überall. Die Zeile in der Datenbank kommt zuletzt: Scheitert ein Schritt davor, sieht
 * der Nutzer die Quelle noch und kann es wiederholen. Mit der Zeile verschwinden auch ihre Abschnitte. `false`,
 * wenn es die Quelle für ihn nicht gibt.
 */
export async function removeSource(
  sourceId: string,
  { own, files, oldStores, records }: Deps & { records: SourceRecords },
): Promise<boolean> {
  const source = await own.find(sourceId);
  if (!source) return false;
  if (source.document) await oldStores.deleteDocument(source.document);
  await files.remove([source.path]);
  await records.remove(sourceId);
  // Bis eben kann noch ein Upload fertig geworden sein. Ab jetzt nimmt der Storage nichts mehr an.
  if (source.state.status !== "ready") await files.remove([source.path]);
  return true;
}

/**
 * Räumt vor dem Löschen eines Notebooks auf: alle Dateien und seinen alten Store bei Google. Danach löscht der
 * Aufrufer die Zeile des Notebooks, und damit verschwinden auch seine Quellen und Nachrichten. `false`, wenn
 * es das Notebook für diesen Nutzer nicht gibt. Dann darf er auch die Zeile nicht löschen.
 */
export async function removeNotebookContents(
  notebookId: string,
  { own, files, oldStores }: Deps,
): Promise<boolean> {
  if (!(await own.ownsNotebook(notebookId))) return false;
  const sources = await own.list(notebookId);
  const store = await oldStores.find(notebookId);
  if (store) await oldStores.deleteStore(store);
  await files.remove(sources.map((source) => source.path));
  return true;
}
