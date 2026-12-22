import { rank } from "../application/find-passages";
import type {
  EmbeddedPassage,
  OwnPassages,
  PassageRecords,
} from "../application/ports";

/** Abschnitte im Arbeitsspeicher, für Tests und zum Messen. */
export class MemoryPassages implements OwnPassages, PassageRecords {
  readonly files = new Map<string, EmbeddedPassage[]>();

  async indexed(sourceIds: string[]) {
    return new Set(sourceIds.filter((id) => this.files.has(id)));
  }

  async search(sourceIds: string[], questions: number[][]) {
    return sourceIds.flatMap((id) =>
      rank(id, this.files.get(id) ?? [], questions),
    );
  }

  async save(sourceId: string, passages: EmbeddedPassage[]) {
    if (!this.files.has(sourceId)) this.files.set(sourceId, passages);
  }
}
