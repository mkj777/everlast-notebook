import {
  suggestTitle,
  type NotebookNames,
} from "@/modules/notebooks/application/suggest-title";
import { currentState } from "../domain/source";
import { excerptOf, parseSummary, summaryCutoffs } from "../domain/summary";
import { checkPdf } from "./check-pdf";
import type {
  OwnSources,
  PdfReader,
  SourceFiles,
  SourceRecords,
  StoredSource,
  SummaryModel,
  SummaryRecords,
} from "./ports";

export type SummaryDeps = {
  records: Pick<SourceRecords, "list">;
  summaryRecords: SummaryRecords;
  summaryModel: SummaryModel;
  names: NotebookNames;
};

/**
 * Übernimmt eine bereite Quelle, der die Zusammenfassung fehlt: eine von vor dieser Funktion oder nach einem
 * Fehler. Gibt es für diesen Nutzer nichts zu tun: `null`.
 */
export async function startSummary(
  sourceId: string,
  { own, summaryRecords }: { own: OwnSources; summaryRecords: SummaryRecords },
): Promise<StoredSource | null> {
  const source = await own.find(sourceId);
  if (source?.state.status !== "ready") return null;
  return (await claim(source, summaryRecords)) ? source : null;
}

/** Der Text liegt nicht in der Datenbank, deshalb wird die Datei noch einmal gelesen. Wirft nicht. */
export function catchUpSummary(
  source: StoredSource,
  deps: SummaryDeps & { files: SourceFiles; reader: PdfReader },
): Promise<void> {
  const readText = async () => {
    const pdf = await deps.files.read(source.path);
    if (!pdf) throw new Error("Datei fehlt");
    const checked = await checkPdf(pdf, deps.reader);
    if ("error" in checked) throw new Error(`Datei: ${checked.error}`);
    return checked.text;
  };
  return summarize(source, readText, deps);
}

/** Direkt nach der Prüfung einer neuen Datei. Wirft nicht: Ohne Zusammenfassung bleibt sie genauso nutzbar. */
export async function summarizeNew(
  source: StoredSource,
  text: string,
  deps: SummaryDeps,
): Promise<void> {
  const claimed = await claim(source, deps.summaryRecords).catch(
    (error: unknown) => {
      console.error(`Quelle ${source.id}: Zusammenfassung geht nicht`, error);
      return false;
    },
  );
  if (claimed) await summarize(source, async () => text, deps);
}

const claim = (source: StoredSource, records: SummaryRecords) =>
  records.start(source.id, summaryCutoffs(new Date()));

async function summarize(
  source: StoredSource,
  readText: () => Promise<string>,
  deps: SummaryDeps,
) {
  const summary = await readText()
    .then((text) => deps.summaryModel.summarize(excerptOf(text)))
    .then(parseSummary)
    .catch((error: unknown) => {
      console.error(`Quelle ${source.id}: keine Zusammenfassung`, error);
      return null;
    });
  try {
    await deps.summaryRecords.finish(source.id, summary);
  } catch (error) {
    // „running“ bleibt stehen. Nach zwei Minuten erlaubt `currentSummary` einen neuen Versuch.
    console.error(`Quelle ${source.id}: Zusammenfassung verloren`, error);
  }
  await nameNotebook(source.notebookId, deps);
}

/**
 * Ein Notebook ohne Namen heißt nach seiner ersten Datei: der ältesten, die nicht gescheitert ist. Welche das
 * ist, kann sich noch ändern, solange mehrere in Arbeit sind. Deshalb läuft das nach jeder fertigen und nach
 * jeder gescheiterten Datei. Hat die erste keine Zusammenfassung, bleibt es bei „Unbenanntes Notebook“.
 */
export async function nameNotebook(
  notebookId: string,
  { records, summaryRecords, names }: Omit<SummaryDeps, "summaryModel">,
): Promise<void> {
  try {
    const now = new Date();
    const first = (await records.list(notebookId)).find(
      (source) => currentState(source, now).status !== "failed",
    );
    const title = first && (await summaryRecords.findTitle(first.id));
    if (title) await suggestTitle(notebookId, title, names);
  } catch (error) {
    console.error(`Notebook ${notebookId}: kein Titel`, error);
  }
}
