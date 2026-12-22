import type { OwnSources } from "@/modules/sources/application/ports";
import type { OwnConversation } from "./ports";

/**
 * Löscht alle Fragen und Antworten eines Notebooks. `false`, wenn es das Notebook für diesen Nutzer nicht
 * gibt. Läuft gerade eine Antwort, geht sie verloren: Ihre Frage ist weg, und `finish` ändert dann nichts.
 */
export async function clearConversation(
  notebookId: string,
  { sources, own }: { sources: OwnSources; own: OwnConversation },
): Promise<boolean> {
  if (!(await sources.ownsNotebook(notebookId))) return false;
  await own.clear(notebookId);
  return true;
}
