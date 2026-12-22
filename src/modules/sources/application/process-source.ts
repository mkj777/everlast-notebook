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
import {
  nameNotebook,
  summarizeNew,
  type SummaryDeps,
} from "./summarize-source";

const IMPORT_ERRORS: Record<SearchIndexFailure, SourceError> = {
  limit: "import_limit",
  unavailable: "import_unavailable",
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

type Deps = {
  records: SourceRecords;
  files: SourceFiles;
  reader: PdfReader;
  index: NotebookIndex;
};

/**
 * Prüft die Datei, macht sie durchsuchbar und fasst sie nebenbei zusammen. Wirft nicht: Das Ergebnis steht
 * im Status der Quelle. Bereit ist sie, sobald der Import fertig ist, auch wenn die Zusammenfassung noch
 * läuft oder scheitert.
 */
export async function processSource(
  source: StoredSource,
  deps: Deps & SummaryDeps,
): Promise<void> {
  let summary: Promise<void> | undefined;
  await makeReady(source, deps, (text) => {
    summary = summarizeNew(source, text, deps);
  });
  // Ist diese Datei gescheitert, gibt vielleicht die nächste den Titel.
  await nameNotebook(source.notebookId, deps);
  await summary;
}

async function makeReady(
  source: StoredSource,
  deps: Deps,
  onText: (text: string) => void,
): Promise<void> {
  const { records, files, index } = deps;
  const outcome = await checkAndImport(source, deps, onText).catch(
    (error: unknown) => {
      console.error(`Quelle ${source.id}: Verarbeitung abgebrochen`, error);
      return { error: "interrupted" as const };
    },
  );
  try {
    const failed = "error" in outcome;
    if (failed && !canRetry(outcome.error)) await files.remove([source.path]);
    const recorded = failed
      ? await records.markFailed(source.id, "processing", outcome.error)
      : await records.markReady(source.id, outcome);
    if (recorded) return;
    // Der Nutzer hat die Quelle inzwischen gelöscht. Was seitdem bei Google ankam, kennt nur noch dieser Lauf.
    await index.remove({
      notebookId: source.notebookId,
      sourceId: source.id,
      document: failed ? null : outcome.document,
    });
    await files.remove([source.path]);
  } catch (error) {
    // Der Status bleibt stehen. Nach einigen Minuten macht `currentState` daraus einen Fehler.
    console.error(`Quelle ${source.id}: Ergebnis nicht gespeichert`, error);
  }
}

async function checkAndImport(
  source: StoredSource,
  { files, reader, index }: Deps,
  onText: (text: string) => void,
): Promise<{ pageCount: number; document: string } | { error: SourceError }> {
  const pdf = await files.read(source.path);
  if (!pdf) return { error: "upload_aborted" };

  const checked = await checkPdf(pdf, reader);
  if ("error" in checked) return checked;
  onText(checked.text);

  try {
    const document = await index.add({
      notebookId: source.notebookId,
      sourceId: source.id,
      pdf,
    });
    return { pageCount: checked.pageCount, document };
  } catch (error) {
    if (!(error instanceof SearchIndexError)) throw error;
    console.error(`Quelle ${source.id}: Import fehlgeschlagen`, error);
    return { error: IMPORT_ERRORS[error.failure] };
  }
}
