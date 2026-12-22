import { findPassages } from "@/modules/retrieval/application/find-passages";
import {
  RetrievalError,
  type Embedder,
  type OwnPassages,
  type PassageRecords,
} from "@/modules/retrieval/application/ports";
import { listSources } from "@/modules/sources/application/list-sources";
import type {
  OwnSources,
  OwnSummaries,
} from "@/modules/sources/application/ports";
import {
  readOwnPages,
  type ReadDeps,
} from "@/modules/sources/application/read-pages";
import { citeAnswer } from "../domain/citations";
import { contextOf, searchTextsOf, type Turn } from "../domain/context";
import type { Answer, AnswerError, Exchange } from "../domain/exchange";
import { overviewOf } from "../domain/overview";
import { parseQuestion } from "../domain/question";
import {
  AnswerModelError,
  type AnswerModel,
  type OwnConversation,
  type QuestionInput,
  type QuestionRecords,
  type QuestionRefusal,
  type StartedQuestion,
} from "./ports";

export type AskRefusal =
  | QuestionRefusal
  | "empty"
  | "too_long"
  /** Keine Datei im Notebook ist bereit. */
  | "no_sources";

type SourceDeps = { sources: OwnSources; summaries: OwnSummaries };

type AnswerDeps = SourceDeps &
  ReadDeps & {
    embedder: Embedder;
    passages: OwnPassages;
    passageRecords: PassageRecords;
    model: AnswerModel;
    own: OwnConversation;
  };

/** Nimmt eine Frage an. Ab jetzt steht sie im Verlauf, und `answerQuestion` muss folgen. */
export async function startQuestion(
  input: { userId: string; notebookId: string } & QuestionInput,
  deps: SourceDeps & { records: QuestionRecords },
): Promise<StartedQuestion | AskRefusal> {
  const { userId, notebookId } = input;
  let question: QuestionInput;
  if ("retryOf" in input) question = { retryOf: input.retryOf };
  else {
    const parsed = parseQuestion(input.question);
    if ("error" in parsed) return parsed.error;
    question = parsed;
  }
  if (!(await deps.sources.ownsNotebook(notebookId))) return "not_found";
  if ((await readySources(notebookId, deps)).length === 0) return "no_sources";
  return deps.records.start({ userId, notebookId, ...question });
}

/** Sucht, antwortet und speichert. Wirft nicht: Ein Fehler ist auch eine Antwort. */
export async function answerQuestion(
  question: StartedQuestion,
  deps: AnswerDeps & { records: QuestionRecords },
): Promise<Exchange> {
  const answer = await findAnswer(question, deps).catch(
    (error: unknown): Answer => {
      console.error(`Frage ${question.id}: keine Antwort`, error);
      return { kind: "error", error: reasonOf(error) };
    },
  );
  try {
    await deps.records.finish(question, answer);
  } catch (error) {
    // Die Antwort fehlt im Verlauf. Nach gut einer Minute macht `currentAnswer` daraus einen Fehler.
    console.error(`Frage ${question.id}: Antwort nicht gespeichert`, error);
  }
  return { id: question.id, question: question.question, answer };
}

function reasonOf(error: unknown): AnswerError {
  if (error instanceof AnswerModelError) return error.failure;
  if (error instanceof RetrievalError && error.failure !== "full")
    return error.failure;
  return "failed";
}

async function findAnswer(
  { id, notebookId, question }: StartedQuestion,
  deps: AnswerDeps,
): Promise<Answer> {
  const [searched, exchanges] = await Promise.all([
    readySources(notebookId, deps),
    deps.own.list(notebookId),
  ]);
  if (searched.length === 0) return { kind: "no_match" };
  // Eine wiederholte Frage kennt nur, was vor ihr stand.
  const earlier = exchanges.filter((exchange) => exchange.id < id);
  const turns: Turn[] = [
    ...contextOf(earlier, idsOf(searched)),
    { role: "user", text: question },
  ];
  const passages = await findPassages(
    { files: searched, questions: searchTextsOf(turns) },
    {
      embedder: deps.embedder,
      own: deps.passages,
      records: deps.passageRecords,
      readPages: (sourceId) => readOwnPages(sourceId, deps.sources, deps),
    },
  );
  const names = new Map(searched.map(({ id, filename }) => [id, filename]));
  const found = await deps.model.answer({
    passages: passages.map(({ sourceId, page, text }) => ({
      sourceId,
      filename: names.get(sourceId)!,
      page,
      text,
    })),
    overview: overviewOf(
      searched.map(({ filename, summary }) => ({
        filename,
        summary: summary.status === "ready" ? summary : undefined,
      })),
    ),
    turns,
  });
  if (!found) return { kind: "no_match" };
  // Noch einmal gelesen: Der Nutzer kann inzwischen eine Datei entfernt haben.
  const ready = await readySources(notebookId, deps);
  return citeAnswer(
    found,
    new Map(ready.map(({ id, filename }) => [id, filename])),
  );
}

const idsOf = (sources: { id: string }[]) =>
  new Set(sources.map(({ id }) => id));

async function readySources(
  notebookId: string,
  { sources, summaries }: SourceDeps,
) {
  const all = await listSources(notebookId, { own: sources, summaries });
  return all.filter(({ state }) => state.status === "ready");
}
