import type { OwnSources, SourceRecords } from "./ports";

/** Der Browser meldet, dass sein Upload gescheitert ist. Sonst fiele es erst nach einigen Minuten auf. */
export async function abortUpload(
  sourceId: string,
  { own, records }: { own: OwnSources; records: SourceRecords },
): Promise<void> {
  if (await own.find(sourceId))
    await records.markFailed(sourceId, "uploading", "upload_aborted");
}
