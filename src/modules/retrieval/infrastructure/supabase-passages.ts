import type { SupabaseClient } from "@supabase/supabase-js";
import {
  RetrievalError,
  type EmbeddedPassage,
  type OwnPassages,
  type PassageRecords,
  type RankedPassage,
} from "../application/ports";

/** So viele Abschnitte gehen auf einmal in die Datenbank, rund 1,5 MB. */
const BATCH = 200;
const FOREIGN_KEY_VIOLATION = "23503";

/** So liest Postgres einen Vektor. Mehr Stellen speichert `halfvec` ohnehin nicht. */
const toVector = (numbers: number[]) =>
  `[${numbers.map((number) => number.toPrecision(5)).join()}]`;

type FoundRow = {
  source_id: string;
  position: number;
  page: number;
  content: string;
  distance: number;
};

/** Mit der Session des Nutzers. Row Level Security entscheidet, was er findet. */
export class SupabaseOwnPassages implements OwnPassages {
  constructor(private readonly session: SupabaseClient) {}

  async indexed(sourceIds: string[]): Promise<Set<string>> {
    const { data } = await this.session
      .from("passages")
      .select("source_id")
      .in("source_id", sourceIds)
      .eq("position", 0)
      .overrideTypes<{ source_id: string }[], { merge: false }>()
      .throwOnError();
    return new Set(data.map((row) => row.source_id));
  }

  async search(
    sourceIds: string[],
    questions: number[][],
  ): Promise<RankedPassage[]> {
    const { data } = await this.session
      .rpc("search_passages", {
        in_sources: sourceIds,
        questions: questions.map(toVector),
      })
      .throwOnError();
    return (data as FoundRow[]).map(({ source_id, content, ...passage }) => ({
      ...passage,
      sourceId: source_id,
      text: content,
    }));
  }
}

export class SupabasePassageRecords implements PassageRecords {
  constructor(private readonly admin: SupabaseClient) {}

  async hasRoom(sourceId: string, count: number): Promise<boolean> {
    const { data } = await this.admin
      .rpc("passages_room", { in_source: sourceId, wanted: count })
      .throwOnError();
    return data === true;
  }

  async save(sourceId: string, passages: EmbeddedPassage[]): Promise<void> {
    // Rückwärts: Der erste Abschnitt kommt mit dem letzten Paket. Bricht es vorher ab, gilt die Datei weiter
    // als nicht durchsuchbar, und der nächste Versuch ergänzt den Rest.
    const rows = passages
      .map(({ page, text, embedding }, position) => ({
        source_id: sourceId,
        position,
        page,
        content: text,
        embedding: toVector(embedding),
      }))
      .reverse();
    for (let from = 0; from < rows.length; from += BATCH) {
      const { error } = await this.admin
        .from("passages")
        .upsert(rows.slice(from, from + BATCH), { ignoreDuplicates: true });
      if (error?.code === FOREIGN_KEY_VIOLATION) return;
      if (error?.message === "passages_full") {
        // Was von dieser Datei schon da ist, nützt niemandem und nähme anderen den Platz.
        await this.admin
          .from("passages")
          .delete()
          .eq("source_id", sourceId)
          .throwOnError();
        throw new RetrievalError("full", { cause: error });
      }
      if (error) throw error;
    }
  }
}
