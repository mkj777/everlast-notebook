import { currentState, type Source } from "../domain/source";
import type { OwnSources, StoredSource } from "./ports";

export const toSource = (stored: StoredSource, now = new Date()): Source => ({
  id: stored.id,
  filename: stored.filename,
  pageCount: stored.pageCount,
  state: currentState(stored, now),
});

export async function listSources(
  notebookId: string,
  { own }: { own: OwnSources },
): Promise<Source[]> {
  const now = new Date();
  return (await own.list(notebookId)).map((stored) => toSource(stored, now));
}
