import { embedFile } from "@/modules/retrieval/application/find-passages";
import {
  RetrievalError,
  type Embedder,
  type PassageRecords,
  type RetrievalFailure,
} from "@/modules/retrieval/application/ports";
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

const IMPORT_ERRORS: Record<RetrievalFailure, SourceError> = {
  limit: "import_limit",
  unavailable: "import_unavailable",
  full: "import_full",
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
  embedder: Embedder;
  passageRecords: PassageRecords;
};

/**
 * Prüft die Datei, macht sie durchsuchbar und fasst sie nebenbei zusammen. Wirft nicht: Das Ergebnis steht
 * im Status der Quelle. Bereit ist sie, sobald ihre Abschnitte gespeichert sind, auch wenn die Zusammenfassung noch
 * läuft oder scheitert.
 */
export async function processSource(
  source: StoredSource,
  deps: Deps & SummaryDeps,
): Promise<void> {
  let summary: Promise<void> | undefined;
  await makeReady(source, deps, (pages) => {
    summary = summarizeNew(source, pages, deps);
  });
  // Ist diese Datei gescheitert, gibt vielleicht die nächste den Titel.
  await nameNotebook(source.notebookId, deps);
  await summary;
}

async function makeReady(
  source: StoredSource,
  deps: Deps,
  onText: (pages: string[]) => void,
): Promise<void> {
  const { records, files } = deps;
  const outcome = await checkAndIndex(source, deps, onText).catch(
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
      : await records.markReady(source.id, outcome.pageCount);
    if (recorded) return;
    // Der Nutzer hat die Quelle inzwischen gelöscht, und mit ihr die Abschnitte.
    await files.remove([source.path]);
  } catch (error) {
    // Der Status bleibt stehen. Nach einigen Minuten macht `currentState` daraus einen Fehler.
    console.error(`Quelle ${source.id}: Ergebnis nicht gespeichert`, error);
  }
}

async function checkAndIndex(
  source: StoredSource,
  { files, reader, embedder, passageRecords }: Deps,
  onText: (pages: string[]) => void,
): Promise<{ pageCount: number } | { error: SourceError }> {
  const pdf = await files.read(source.path);
  if (!pdf) return { error: "upload_aborted" };

  const checked = await checkPdf(pdf, reader);
  if ("error" in checked) return checked;
  onText(checked.pages);

  try {
    const passages = await embedFile(source, checked.pages, embedder);
    await passageRecords.save(source.id, passages);
    return { pageCount: checked.pageCount };
  } catch (error) {
    if (!(error instanceof RetrievalError)) throw error;
    console.error(`Quelle ${source.id}: nicht durchsuchbar`, error);
    return { error: IMPORT_ERRORS[error.failure] };
  }
}
