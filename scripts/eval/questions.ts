import type { Exchange } from "@/modules/conversation/domain/exchange";
import { readFixture } from "./corpus.ts";

export type Question = {
  id: string;
  kind: string;
  /** Wie viele Dateien im Notebook liegen, oder „alt“ bei den Fragen aus #5, #55 und #59. */
  group: string;
  files: string[];
  question: string;
  history: Exchange[];
  /**
   * Diese Dateien muss die Antwort belegen, jeweils auf einer der Seiten. `null` statt Seiten: irgendwo.
   * `null` statt Dateien: Die Frage gehört abgelehnt.
   */
  need: Record<string, number[] | null> | null;
  facts: RegExp[];
  never?: RegExp;
};

type Turn = { role: string; text: string | null };
type ManyFiles = {
  notebooks: Record<string, string[]>;
  questions: {
    id: string;
    phase: "einstellen" | "messen";
    kind: string;
    notebook: string;
    question: string;
    history?: Turn[];
    need: Question["need"];
    facts?: string[];
  }[];
};
type OldQuestion = {
  id: string;
  kind: string;
  question: string;
  history?: Turn[];
  files?: string[];
  expected: {
    source: string;
    pages?: number[];
    answer?: string;
    never?: string;
  } | null;
};

/** `einstellen` und `messen` sind verschiedene Fragen, sonst misst man, was man selbst eingestellt hat. */
export async function readQuestions(sets: string[]): Promise<Question[]> {
  const many = await readFixture<ManyFiles>("many-files.json");
  const fresh = many.questions
    .filter(({ phase }) => sets.includes(phase))
    .map((q) => ({
      ...q,
      group: q.notebook,
      files: many.notebooks[q.notebook]!,
      history: exchangesOf(q.history),
      facts: (q.facts ?? []).map((fact) => new RegExp(fact, "is")),
    }));
  if (!sets.includes("alt")) return fresh;
  const old = await Promise.all(
    ["questions", "judgement", "overview"].map((name) =>
      readFixture<OldQuestion[]>(`${name}.json`),
    ),
  );
  return [
    ...fresh,
    ...old.flat().map(({ id, kind, question, history, files, expected }) => ({
      id,
      kind,
      group: "alt",
      question,
      files: files ?? ["bdsg", "nist-csf", "ragas"],
      history: exchangesOf(history),
      need: expected && { [expected.source]: expected.pages ?? null },
      facts: expected?.answer ? [new RegExp(expected.answer, "is")] : [],
      never: expected?.never ? new RegExp(expected.never, "i") : undefined,
    })),
  ];
}

/** Der Verlauf, wie ihn die App gespeichert hätte. */
function exchangesOf(turns: Turn[] = []): Exchange[] {
  const exchanges: Exchange[] = [];
  for (let i = 0; i < turns.length; i += 2) {
    const text = turns[i + 1]?.text;
    exchanges.push({
      id: i,
      question: turns[i]!.text!,
      answer: text
        ? { kind: "answer", text, citations: [] }
        : { kind: "no_match" },
    });
  }
  return exchanges;
}
