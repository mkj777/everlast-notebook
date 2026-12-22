import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  OwnSources,
  OwnSummaries,
  StoredSource,
} from "@/modules/sources/application/ports";
import { currentAnswer, type Answer, type Exchange } from "../domain/exchange";
import { MAX_QUESTION_LENGTH } from "../domain/question";
import { FakeAnswerModel } from "../infrastructure/fake-answer-model";
import { answerQuestion, startQuestion } from "./ask-question";
import { clearConversation } from "./clear-conversation";
import {
  AnswerModelError,
  type AnswerModel,
  type OwnConversation,
  type QuestionRecords,
} from "./ports";

const MINE = "mein-notebook";
const source = (
  id: string,
  status: "ready" | "processing" = "ready",
): StoredSource => ({
  id,
  notebookId: MINE,
  filename: `${id}.pdf`,
  pageCount: 1,
  state: { status },
  createdAt: new Date(),
  processingStartedAt: new Date(),
  path: id,
  document: id,
});

let stored: StoredSource[];
let summaries: OwnSummaries;
let saved: Answer[];
let earlier: Exchange[];
let model: AnswerModel;
let start: ReturnType<typeof vi.fn<QuestionRecords["start"]>>;

beforeEach(() => {
  stored = [source("bereit"), source("in-arbeit", "processing")];
  summaries = { list: async () => new Map() };
  saved = [];
  earlier = [];
  model = new FakeAnswerModel();
  start = vi.fn<QuestionRecords["start"]>(async (input) => ({
    id: 10,
    userId: input.userId,
    notebookId: input.notebookId,
    question: "question" in input ? input.question : "Von vorhin",
  }));
  vi.spyOn(console, "error").mockImplementation(() => {});
});

const deps = () => ({
  sources: {
    ownsNotebook: async (id) => id === MINE,
    list: async (id) => (id === MINE ? stored : []),
  } as OwnSources,
  summaries,
  stores: { find: async () => "stores/mein", claim: async () => null },
  records: {
    start,
    finish: async (_question, answer) => void saved.push(answer),
  } as QuestionRecords,
  model,
  own: {
    list: async (id) => (id === MINE ? earlier : []),
    clear: async () => void (earlier = []),
  } as OwnConversation,
});

const ask = (question: string, notebookId = MINE) =>
  startQuestion({ userId: "ich", notebookId, question }, deps());

async function answerTo(question: string) {
  const started = await ask(question);
  if (typeof started === "string") throw new Error(started);
  const { answer } = await answerQuestion(started, deps());
  expect(saved).toEqual([answer]);
  return answer!;
}

describe("Annehmen", () => {
  it.each([
    ["leer", " \n", MINE, "empty"],
    ["zu lang", "x".repeat(MAX_QUESTION_LENGTH + 1), MINE, "too_long"],
    ["fremdes Notebook", "Warum?", "fremd", "not_found"],
  ])("%s", async (_case, question, notebookId, refusal) => {
    expect(await ask(question, notebookId)).toBe(refusal);
    expect(start).not.toHaveBeenCalled();
  });

  it("ohne bereite Datei wird nicht gefragt", async () => {
    stored = [source("in-arbeit", "processing")];
    expect(await ask("Warum?")).toBe("no_sources");
    expect(start).not.toHaveBeenCalled();
  });
});

describe("Folgefragen", () => {
  const FOLLOW_UP = "Und was steht dort zu den Kosten?";
  const answered = (id: number, question: string): Exchange => ({
    id,
    question,
    answer: { kind: "no_match" },
  });

  it("finden die Stelle, ohne das Thema zu wiederholen", async () => {
    earlier = [answered(1, "Kann ich etwas zurückgeben?")];
    expect(await answerTo(FOLLOW_UP)).toMatchObject({
      text: "Die Rücksendung kostet 5 Euro.",
      citations: [{ sourceId: "bereit", page: 2 }],
    });
  });

  it("finden nach dem Leeren nichts mehr", async () => {
    earlier = [answered(1, "Kann ich etwas zurückgeben?")];
    expect(await clearConversation(MINE, deps())).toBe(true);
    expect(await answerTo(FOLLOW_UP)).toEqual({ kind: "no_match" });
  });

  it("ein fremdes Notebook lässt sich nicht leeren", async () => {
    earlier = [answered(1, "Warum?")];
    expect(await clearConversation("fremd", deps())).toBe(false);
    expect(earlier).toHaveLength(1);
  });

  it("eine wiederholte Frage kennt nur, was vor ihr stand", async () => {
    earlier = [
      answered(9, "Vorher"),
      { id: 10, question: "Von vorhin", answer: null },
      answered(11, "Nachher"),
    ];
    const search = vi.spyOn(model, "answer");
    await answerTo("Von vorhin");
    expect(search.mock.calls[0]![0].turns.map(({ text }) => text)).toEqual([
      "Vorher",
      null,
      "Von vorhin",
    ]);
  });
});

describe("Überblick", () => {
  const about = (text: string) => ({
    startedAt: new Date(),
    state: { status: "ready" as const, text, topic: "Thema" },
  });
  /** Was das Modell bei jeder Frage über die Dateien erfährt. */
  async function overviews(...before: (() => void)[]) {
    const search = vi.spyOn(model, "answer");
    for (const change of before) {
      change();
      const started = await ask("Warum?");
      if (typeof started === "string") throw new Error(started);
      await answerQuestion(started, deps());
    }
    return search.mock.calls.map(([{ overview }]) => overview);
  }

  it("stimmt ab der nächsten Frage, wenn eine Datei dazukommt oder wegfällt", async () => {
    const known = new Map([
      ["bereit", about("Ein Mietvertrag.")],
      ["in-arbeit", about("Eine Hausordnung.")],
    ]);
    summaries = { list: async () => known };
    expect(
      await overviews(
        () => {},
        () => (stored = [source("bereit"), source("in-arbeit")]),
        () => (stored = [source("in-arbeit")]),
      ),
    ).toEqual([
      "- bereit.pdf: Ein Mietvertrag.",
      "- bereit.pdf: Ein Mietvertrag.\n- in-arbeit.pdf: Eine Hausordnung.",
      "- in-arbeit.pdf: Eine Hausordnung.",
    ]);
  });

  it("fehlt er, zum Beispiel vor der Migration, gibt es trotzdem eine Antwort", async () => {
    summaries = { list: () => Promise.reject(new Error("Tabelle fehlt")) };
    expect(await overviews(() => {})).toEqual(["- bereit.pdf"]);
    expect(saved).toMatchObject([{ kind: "answer" }]);
  });
});

describe("Antworten", () => {
  it("sucht nur in bereiten Quellen und speichert die Antwort mit ihren Zitaten", async () => {
    const search = vi.spyOn(model, "answer");
    const answer = await answerTo("Wie lange kann ich etwas zurückgeben?");
    expect(search).toHaveBeenCalledWith({
      store: "stores/mein",
      sourceIds: ["bereit"],
      overview: "- bereit.pdf",
      turns: [{ role: "user", text: "Wie lange kann ich etwas zurückgeben?" }],
    });
    expect(answer).toMatchObject({
      kind: "answer",
      citations: [
        {
          sourceId: "bereit",
          page: 1,
          excerpt: "Die Rückgabe ist innerhalb von 14 Tagen möglich.",
        },
        { sourceId: "bereit", page: 1 },
      ],
    });
  });

  it.each([
    ["themenfremde Frage", "Wie hoch ist der Mindestlohn?"],
    ["nur Zitate auf unbekannte Quellen", "Was ist erfunden?"],
  ])("%s: keine passende Stelle", async (_case, question) => {
    expect(await answerTo(question)).toEqual({ kind: "no_match" });
  });

  it("eine Datei, die während der Suche entfernt wird, zitiert niemand mehr", async () => {
    const fake = model;
    model = {
      answer: async (input) => {
        const found = await fake.answer(input);
        stored = [];
        return found;
      },
    };
    expect(await answerTo("Warum?")).toEqual({ kind: "no_match" });
  });

  it.each([
    [new AnswerModelError("limit"), "limit"],
    [new AnswerModelError("timeout"), "timeout"],
    [new Error("kaputt"), "failed"],
  ])("%s wird zur gespeicherten Fehlermeldung", async (error, reason) => {
    model = { answer: () => Promise.reject(error) };
    expect(await answerTo("Warum?")).toEqual({ kind: "error", error: reason });
  });
});

it("eine Frage ohne Antwort läuft noch, nach gut einer Minute gilt sie als abgebrochen", () => {
  const askedAt = new Date("2026-12-22T12:00:00Z");
  const after = (seconds: number) =>
    currentAnswer(
      { answer: null, askedAt },
      new Date(askedAt.getTime() + seconds * 1000),
    );
  expect(after(60)).toBeNull();
  expect(after(76)).toEqual({ kind: "error", error: "interrupted" });
  expect(currentAnswer({ answer: null, askedAt: null }, askedAt)).toMatchObject(
    { error: "interrupted" },
  );
});
