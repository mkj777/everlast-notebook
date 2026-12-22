import { COVER_ATTEMPT_MS, isCover, MAX_COVER_ATTEMPTS } from "../domain/cover";
import type { CoverRecords, OwnCovers, OwnSources } from "./ports";

/**
 * Der Browser möchte das Deckblatt einer bereiten Datei zeichnen. `exists`: Das hat schon jemand getan.
 * `null`: Es gibt die Datei für diesen Nutzer nicht, oder es soll gerade niemand versuchen.
 */
export async function startCover(
  sourceId: string,
  {
    own,
    covers,
    coverRecords,
  }: { own: OwnSources; covers: OwnCovers; coverRecords: CoverRecords },
): Promise<"started" | "exists" | null> {
  const source = await own.find(sourceId);
  if (source?.state.status !== "ready") return null;
  const started = await coverRecords.start(sourceId, {
    maxAttempts: MAX_COVER_ATTEMPTS,
    abandonedBefore: new Date(Date.now() - COVER_ATTEMPT_MS),
  });
  if (started) return "started";
  return (await covers.list()).has(sourceId) ? "exists" : null;
}

/**
 * Speichert, was der Browser gezeichnet hat. Ob es wirklich die erste Seite zeigt, weiß der Server nicht. Zu
 * sehen bekommt es nur, wer es geschickt hat. `false`, wenn es kein Bild ist oder niemand darauf wartet.
 */
export async function saveCover(
  sourceId: string,
  image: Uint8Array,
  { own, coverRecords }: { own: OwnSources; coverRecords: CoverRecords },
): Promise<boolean> {
  if (!isCover(image) || !(await own.find(sourceId))) return false;
  return coverRecords.save(sourceId, image);
}
