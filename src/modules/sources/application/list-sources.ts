import { currentState, type Source } from "../domain/source";
import { currentSummary, type SummaryState } from "../domain/summary";
import type { OwnSources, OwnSummaries, StoredSource } from "./ports";

export const toSource = (
  stored: StoredSource,
  summary: SummaryState = { status: "none" },
  now = new Date(),
): Source => ({
  id: stored.id,
  filename: stored.filename,
  pageCount: stored.pageCount,
  state: currentState(stored, now),
  summary,
});

export async function listSources(
  notebookId: string,
  { own, summaries }: { own: OwnSources; summaries: OwnSummaries },
): Promise<Source[]> {
  const [sources, known] = await Promise.all([
    own.list(notebookId),
    // Ohne Zusammenfassungen funktioniert alles andere weiter.
    summaries.list(notebookId).catch((error: unknown) => {
      console.error("Zusammenfassungen nicht gelesen", error);
      return null;
    }),
  ]);
  const now = new Date();
  return sources.map((stored) =>
    toSource(
      stored,
      known ? currentSummary(known.get(stored.id), now) : undefined,
      now,
    ),
  );
}
