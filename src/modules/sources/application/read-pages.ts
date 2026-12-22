import { checkPdf } from "./check-pdf";
import type { OwnSources, PdfReader, SourceFiles } from "./ports";

export type ReadDeps = { files: SourceFiles; reader: PdfReader };

/**
 * Der Text jeder Seite einer schon geprüften Datei. Er liegt nicht am Stück in der Datenbank, deshalb wird das
 * PDF noch einmal gelesen. Wirft, wenn das nicht geht.
 */
export async function readPages(
  path: string,
  { files, reader }: ReadDeps,
): Promise<string[]> {
  const pdf = await files.read(path);
  if (!pdf) throw new Error("Datei fehlt");
  const checked = await checkPdf(pdf, reader);
  if ("error" in checked) throw new Error(`Datei: ${checked.error}`);
  return checked.pages;
}

/** Dasselbe nach der ID. Eine fremde Quelle gibt es hier nicht. */
export async function readOwnPages(
  sourceId: string,
  own: OwnSources,
  deps: ReadDeps,
): Promise<string[]> {
  const source = await own.find(sourceId);
  if (!source) throw new Error("Quelle fehlt");
  return readPages(source.path, deps);
}
