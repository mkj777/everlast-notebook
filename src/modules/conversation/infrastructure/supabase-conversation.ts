import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  OwnConversation,
  QuestionInput,
  QuestionRecords,
  QuestionRefusal,
  StartedQuestion,
} from "../application/ports";
import {
  currentAnswer,
  SECONDS_PER_ANSWER,
  type Answer,
  type AnswerError,
  type Citation,
  type Exchange,
} from "../domain/exchange";

/** So steht ein Zitat in `messages.citations`. */
type CitationRow = {
  source_id: string;
  page: number;
  quoted_text: string;
  excerpt: string;
  positions: number[];
};

type AnswerRow = {
  kind: Answer["kind"];
  /** Der Text der Antwort oder der Grund des Fehlers. */
  content: string;
  citations: CitationRow[];
};

type QuestionRow = {
  id: number;
  user_id: string;
  notebook_id: string;
  content: string;
  asked_at: string | null;
};

type MessageRow = AnswerRow & {
  id: number;
  role: "user" | "assistant";
  answer_to: number | null;
  asked_at: string | null;
};

const toRow = (answer: Answer): AnswerRow => ({
  kind: answer.kind,
  content:
    answer.kind === "answer"
      ? answer.text
      : answer.kind === "error"
        ? answer.error
        : "",
  citations:
    answer.kind === "answer"
      ? answer.citations.map((citation) => ({
          source_id: citation.sourceId,
          page: citation.page,
          quoted_text: citation.quotedText,
          excerpt: citation.excerpt,
          positions: citation.positions,
        }))
      : [],
});

function toAnswer({ kind, content, citations }: AnswerRow): Answer {
  if (kind === "no_match") return { kind };
  if (kind === "error") return { kind, error: content as AnswerError };
  return {
    kind,
    text: content,
    citations: citations.map((row): Citation => ({
      sourceId: row.source_id,
      page: row.page,
      quotedText: row.quoted_text,
      excerpt: row.excerpt,
      positions: row.positions,
    })),
  };
}

/** Mit der Session des Nutzers. Row Level Security entscheidet, was er sieht. */
export class SupabaseOwnConversation implements OwnConversation {
  constructor(private readonly session: SupabaseClient) {}

  async list(notebookId: string): Promise<Exchange[]> {
    const data = await this.rows(notebookId);
    const answers = new Map(
      data
        .filter(({ role }) => role === "assistant")
        .map((row) => [row.answer_to, toAnswer(row)]),
    );
    const now = new Date();
    return data
      .filter(({ role }) => role === "user")
      .map((row) => ({
        id: row.id,
        question: row.content,
        answer: currentAnswer(
          {
            answer: answers.get(row.id) ?? null,
            askedAt: row.asked_at === null ? null : new Date(row.asked_at),
          },
          now,
        ),
      }));
  }

  async clear(notebookId: string): Promise<void> {
    await this.session
      .from("messages")
      .delete()
      .eq("notebook_id", notebookId)
      .throwOnError();
  }

  /**
   * Supabase liefert pro Abfrage höchstens 1000 Zeilen. Geladen wird darum ab der letzten `id` weiter, bis
   * nichts mehr kommt, auch wenn jemand die Grenze kleiner stellt.
   */
  private async rows(notebookId: string) {
    const rows: MessageRow[] = [];
    for (;;) {
      const { data } = await this.session
        .from("messages")
        .select("id, role, kind, content, citations, answer_to, asked_at")
        .eq("notebook_id", notebookId)
        .gt("id", rows.at(-1)?.id ?? 0)
        .order("id")
        .overrideTypes<MessageRow[], { merge: false }>()
        .throwOnError();
      if (data.length === 0) return rows;
      rows.push(...data);
    }
  }
}

/** Fehler aus der Funktion `start_answer`. */
const REFUSALS = new Set<string>([
  "not_found",
  "busy",
  "user_limit",
  "app_limit",
] satisfies QuestionRefusal[]);

const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";

/** Fragen pro Minute. */
export type QuestionLimits = { perUser: number; forEveryone: number };

/** Mit den Rechten des Servers, denn Antworten darf kein Nutzer selbst schreiben. */
export class SupabaseQuestionRecords implements QuestionRecords {
  constructor(
    private readonly admin: SupabaseClient,
    private readonly limits: QuestionLimits,
  ) {}

  async start(
    input: { userId: string; notebookId: string } & QuestionInput,
  ): Promise<StartedQuestion | QuestionRefusal> {
    const { data, error } = await this.admin
      .rpc("start_answer", {
        asking_user: input.userId,
        in_notebook: input.notebookId,
        question: "question" in input ? input.question : null,
        retry_of: "retryOf" in input ? input.retryOf : null,
        seconds_per_answer: SECONDS_PER_ANSWER,
        per_user: this.limits.perUser,
        for_everyone: this.limits.forEveryone,
      })
      .single<QuestionRow>();
    if (!error)
      return {
        id: data.id,
        userId: data.user_id,
        notebookId: data.notebook_id,
        question: data.content,
      };
    if (REFUSALS.has(error.message)) return error.message as QuestionRefusal;
    throw error;
  }

  async finish(question: StartedQuestion, answer: Answer): Promise<void> {
    const { error } = await this.admin.from("messages").insert({
      user_id: question.userId,
      notebook_id: question.notebookId,
      role: "assistant",
      answer_to: question.id,
      ...toRow(answer),
    });
    const settled =
      error?.code === UNIQUE_VIOLATION || error?.code === FOREIGN_KEY_VIOLATION;
    if (error && !settled) throw error;
  }
}
