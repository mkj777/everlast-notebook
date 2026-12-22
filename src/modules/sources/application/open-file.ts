import type { OwnSources, SourceFiles } from "./ports";

/**
 * Eine kurzlebige URL zum Lesen der Datei. `null`, wenn es die Quelle für diesen Nutzer nicht gibt oder ihre
 * Datei nicht geprüft ist.
 */
export async function openFile(
  sourceId: string,
  { own, files }: { own: OwnSources; files: SourceFiles },
): Promise<string | null> {
  const source = await own.find(sourceId);
  if (source?.state.status !== "ready") return null;
  return files.createDownloadUrl(source.path);
}
