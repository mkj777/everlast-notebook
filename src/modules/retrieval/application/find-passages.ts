import { selectPassages, splitPages } from "../domain/passages";
import { distanceBetween } from "../domain/similarity";
import {
  RetrievalError,
  type EmbeddedPassage,
  type Embedder,
  type OwnPassages,
  type PassageRecords,
  type RankedPassage,
} from "./ports";

type File = { id: string; filename: string };

/** Zerlegt eine Datei und berechnet die Vektoren. Gespeichert ist danach noch nichts. */
export async function embedFile(
  { filename }: Pick<File, "filename">,
  pages: string[],
  embedder: Embedder,
): Promise<EmbeddedPassage[]> {
  const passages = splitPages(pages);
  const embeddings = await embedder.embedPassages(
    filename,
    passages.map(({ text }) => text),
  );
  return passages.map((passage, index) => ({
    ...passage,
    embedding: embeddings[index]!,
  }));
}

type IndexDeps = {
  embedder: Embedder;
  passages: OwnPassages;
  passageRecords: PassageRecords;
  /** Liest eine Datei neu, deren Abschnitte fehlen. */
  readPages: (sourceId: string) => Promise<string[]>;
};

/**
 * Sucht die Abschnitte, mit denen sich eine Frage beantworten lässt. Dateien von vor der eigenen Suche haben
 * noch keine. Sie werden dabei nachgeholt, und die Frage bekommt sie auch dann, wenn das Speichern scheitert.
 * Nur wenn kein Platz mehr ist, bleiben sie außen vor: Sonst würden ihre Vektoren jedes Mal neu bezahlt.
 */
export async function findPassages(
  { files, questions }: { files: File[]; questions: string[] },
  deps: IndexDeps,
): Promise<RankedPassage[]> {
  const [queries, { indexed, missing }] = await Promise.all([
    deps.embedder.embedQuestions(questions),
    splitByIndex(files, deps.passages),
  ]);
  const [known, ...added] = await Promise.all([
    indexed.length > 0
      ? deps.passages.search(
          indexed.map(({ id }) => id),
          queries,
        )
      : [],
    ...missing.map(async (file) =>
      rank(file.id, await indexFile(file, deps), queries),
    ),
  ]);
  const found = [...known, ...added.flat()];
  if (found.length === 0) throw new RetrievalError("failed");
  const order = new Map(files.map(({ id }, index) => [id, index]));
  return selectPassages(
    found.toSorted((a, b) => order.get(a.sourceId)! - order.get(b.sourceId)!),
  );
}

/** Holt fehlende Abschnitte nach, ohne dass jemand fragt. Wirft nicht. */
export async function indexMissing(
  files: File[],
  deps: IndexDeps,
): Promise<void> {
  const { missing } = await splitByIndex(files, deps.passages);
  for (const file of missing) await indexFile(file, deps);
}

async function splitByIndex(files: File[], own: OwnPassages) {
  const indexed = await own
    .indexed(files.map(({ id }) => id))
    .catch((error: unknown) => {
      // Ohne Datenbank dauert die Frage länger, sie bleibt aber beantwortbar.
      console.error("Abschnitte nicht gelesen", error);
      return new Set<string>();
    });
  return {
    indexed: files.filter(({ id }) => indexed.has(id)),
    missing: files.filter(({ id }) => !indexed.has(id)),
  };
}

async function indexFile(
  file: File,
  { embedder, passageRecords, readPages }: IndexDeps,
): Promise<EmbeddedPassage[]> {
  try {
    const pages = await readPages(file.id);
    const room = await passageRecords
      .hasRoom(file.id, splitPages(pages).length)
      .catch((error: unknown) => {
        console.error(`Quelle ${file.id}: Platz nicht geprüft`, error);
        return true;
      });
    if (!room) {
      console.error(`Quelle ${file.id}: kein Platz für Abschnitte`);
      return [];
    }
    const passages = await embedFile(file, pages, embedder);
    await passageRecords.save(file.id, passages).catch((error: unknown) => {
      console.error(`Quelle ${file.id}: Abschnitte nicht gespeichert`, error);
    });
    return passages;
  } catch (error) {
    // Eine einzelne Datei soll die Antwort aus den anderen nicht verhindern.
    console.error(`Quelle ${file.id}: Abschnitte nicht nachgeholt`, error);
    return [];
  }
}

/** Dieselbe Reihenfolge wie `OwnPassages.search`, nur ohne Datenbank. */
export const rank = (
  sourceId: string,
  passages: EmbeddedPassage[],
  questions: number[][],
): RankedPassage[] =>
  passages.map(({ page, text, embedding }, position) => ({
    sourceId,
    position,
    page,
    text,
    distance: Math.min(
      ...questions.map((question) => distanceBetween(question, embedding)),
    ),
  }));
