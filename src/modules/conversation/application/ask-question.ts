import type { NotebookStores } from "@/modules/retrieval/application/notebook-index";
import { listSources } from "@/modules/sources/application/list-sources";
import type { OwnSources } from "@/modules/sources/application/ports";
import { citeAnswer } from "../domain/citations";
import { contextOf } from "../domain/context";
import type { Answer, Exchange } from "../domain/exchange";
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

/** Nimmt eine Frage an. Ab jetzt steht sie im Verlauf, und `answerQuestion` muss folgen. */
export async function startQuestion(
  input: { userId: string; notebookId: string } & QuestionInput,
  { sources, records }: { sources: OwnSources; records: QuestionRecords },
): Promise<StartedQuestion | AskRefusal> {
  const { userId, notebookId } = input;
  let question: QuestionInput;
  if ("retryOf" in input) question = { retryOf: input.retryOf };
  else {
    const parsed = parseQuestion(input.question);
    if ("error" in parsed) return parsed.error;
    question = parsed;
  }
  if (!(await sources.ownsNotebook(notebookId))) return "not_found";
  if ((await readySources(notebookId, sources)).size === 0) return "no_sources";
  return records.start({ userId, notebookId, ...question });
}

/** Sucht, antwortet und speichert. Wirft nicht: Ein Fehler ist auch eine Antwort. */
export async function answerQuestion(
  question: StartedQuestion,
  deps: {
    sources: OwnSources;
    stores: NotebookStores;
    model: AnswerModel;
    records: QuestionRecords;
    own: OwnConversation;
  },
): Promise<Exchange> {
  const answer = await findAnswer(question, deps).catch(
    (error: unknown): Answer => {
      console.error(`Frage ${question.id}: keine Antwort`, error);
      return {
        kind: "error",
        error: error instanceof AnswerModelError ? error.failure : "failed",
      };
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

async function findAnswer(
  { id, notebookId, question }: StartedQuestion,
  {
    sources,
    stores,
    model,
    own,
  }: {
    sources: OwnSources;
    stores: NotebookStores;
    model: AnswerModel;
    own: OwnConversation;
  },
): Promise<Answer> {
  const [store, searched, exchanges] = await Promise.all([
    stores.find(notebookId),
    readySources(notebookId, sources),
    own.list(notebookId),
  ]);
  if (!store || searched.size === 0) return { kind: "no_match" };
  // Eine wiederholte Frage kennt nur, was vor ihr stand.
  const earlier = exchanges.filter((exchange) => exchange.id < id);
  const found = await model.answer({
    store,
    sourceIds: [...searched],
    turns: [...contextOf(earlier, searched), { role: "user", text: question }],
  });
  if (!found) return { kind: "no_match" };
  // Noch einmal gelesen: Der Nutzer kann inzwischen eine Datei entfernt haben.
  return citeAnswer(found, await readySources(notebookId, sources));
}

async function readySources(notebookId: string, own: OwnSources) {
  const all = await listSources(notebookId, { own });
  return new Set(
    all.filter(({ state }) => state.status === "ready").map(({ id }) => id),
  );
}
