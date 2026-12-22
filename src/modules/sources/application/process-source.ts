import type { NotebookIndex } from "@/modules/retrieval/application/notebook-index";
import {
  SearchIndexError,
  type SearchIndexFailure,
} from "@/modules/retrieval/application/search-index";
import { canRetry, currentState, type SourceError } from "../domain/source";
import { checkPdf } from "./check-pdf";
import type {
  OwnSources,
  PdfReader,
  SourceFiles,
  SourceRecords,
  StoredSource,
} from "./ports";

const IMPORT_ERRORS: Record<SearchIndexFailure, SourceError> = {
  limit: "import_limit",
  timeout: "import_timeout",
  failed: "import_failed",
};

/**
 * Nimmt eine hochgeladene Quelle in Arbeit, auch zum zweiten Mal nach einem vorübergehenden Fehler. Ab
 * jetzt lässt sich ihre Datei nicht mehr austauschen. Gibt es für diesen Nutzer nichts zu tun: `null`.
 */
export async function startProcessing(
  sourceId: string,
  { own, records }: { own: OwnSources; records: SourceRecords },
): Promise<StoredSource | null> {
  const source = await own.find(sourceId);
  if (!source) return null;
  const state = currentState(source, new Date());
  const waiting =
    source.state.status === "uploading" ||
    (state.status === "failed" && canRetry(state.error));
  return waiting && (await records.startProcessing(source)) ? source : null;
}

/** Prüft die Datei und macht sie durchsuchbar. Wirft nicht: Das Ergebnis steht im Status der Quelle. */
export async function processSource(
  source: StoredSource,
  deps: {
    records: SourceRecords;
    files: SourceFiles;
    reader: PdfReader;
    index: NotebookIndex;
  },
): Promise<void> {
  const { records, files, index } = deps;
  try {
    const result = await checkAndImport(source, deps);
    if ("error" in result) {
      if (!canRetry(result.error)) await files.remove([source.path]);
      await records.markFailed(source.id, "processing", result.error);
      return;
    }
    if (await records.markReady(source.id, result)) return;
    // Der Nutzer hat die Quelle inzwischen gelöscht. Das Dokument gab es da noch nicht.
    await index.remove({ ...source, ...result, sourceId: source.id });
    await files.remove([source.path]);
  } catch (error) {
    console.error(`Quelle ${source.id}: Verarbeitung abgebrochen`, error);
    await records
      .markFailed(source.id, "processing", "interrupted")
      // Dann zeigt `currentState` nach einigen Minuten dasselbe an.
      .catch((reason: unknown) => console.error(reason));
  }
}

async function checkAndImport(
  source: StoredSource,
  {
    files,
    reader,
    index,
  }: { files: SourceFiles; reader: PdfReader; index: NotebookIndex },
): Promise<{ pageCount: number; document: string } | { error: SourceError }> {
  const pdf = await files.read(source.path);
  if (!pdf) return { error: "upload_aborted" };

  const checked = await checkPdf(pdf, reader);
  if ("error" in checked) return checked;

  try {
    const document = await index.add({
      notebookId: source.notebookId,
      sourceId: source.id,
      pdf,
    });
    return { ...checked, document };
  } catch (error) {
    if (!(error instanceof SearchIndexError)) throw error;
    console.error(`Quelle ${source.id}: Import fehlgeschlagen`, error);
    return { error: IMPORT_ERRORS[error.failure] };
  }
}
