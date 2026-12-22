import { expect, it } from "vitest";
import {
  CONTEXT_ANSWER_LENGTH,
  CONTEXT_EXCHANGES,
  contextOf,
  searchTextsOf,
} from "./context";
import type { Answer, Exchange } from "./exchange";
import { MAX_QUESTION_LENGTH } from "./question";

const READY = new Set(["vertrag"]);

const answered = (text: string, ...sourceIds: string[]): Answer => ({
  kind: "answer",
  text,
  citations: sourceIds.map((sourceId) => ({
    sourceId,
    page: 1,
    quotedText: text,
    excerpt: text,
    positions: [],
  })),
});
const exchange = (question: string, answer: Answer | null): Exchange => ({
  id: 1,
  question,
  answer,
});
/** Fragen und Antworten im Wechsel, „–“ für „steht nicht in den Quellen“. */
const read = (...earlier: Exchange[]) =>
  contextOf(earlier, READY).map(({ text }) => text ?? "–");

it("Fragen und belegte Antworten gehen mit, die älteste zuerst", () => {
  const earlier = [
    exchange("Wie lange?", answered("14 Tage.", "vertrag")),
    exchange("Und danach?", answered("Voller Preis.", "vertrag")),
  ];
  expect(contextOf(earlier, READY)).toEqual([
    { role: "user", text: "Wie lange?" },
    { role: "assistant", text: "14 Tage." },
    { role: "user", text: "Und danach?" },
    { role: "assistant", text: "Voller Preis." },
  ]);
});

it("ohne Treffer bleibt das Thema erhalten", () => {
  expect(read(exchange("Mindestlohn?", { kind: "no_match" }))).toEqual([
    "Mindestlohn?",
    "–",
  ]);
});

it("der Text einer Antwort fehlt, sobald eine ihrer Quellen fehlt", () => {
  expect(
    read(
      exchange("Kaution?", answered("500 Euro.", "entfernt")),
      exchange("Frist?", answered("14 Tage.", "vertrag", "entfernt")),
    ),
  ).toEqual(["Kaution?", "–", "Frist?", "–"]);
});

it("Fehler und offene Fragen fehlen und verdrängen nichts", () => {
  const failed = exchange("Kaputt?", { kind: "error", error: "timeout" });
  expect(
    read(
      exchange("Wie lange?", answered("14 Tage.", "vertrag")),
      ...Array<Exchange>(CONTEXT_EXCHANGES).fill(failed),
      exchange("Offen?", null),
    ),
  ).toEqual(["Wie lange?", "14 Tage."]);
});

it("bleibt begrenzt, auch bei vielen langen Antworten, und behält die neuesten", () => {
  const context = read(
    ...Array.from({ length: 200 }, (_, index) =>
      exchange(
        String(index).padEnd(MAX_QUESTION_LENGTH, "?"),
        // Das Emoji liegt genau auf der Grenze.
        answered(
          "x".repeat(CONTEXT_ANSWER_LENGTH - 1) + "🙂".repeat(50_000),
          "vertrag",
        ),
      ),
    ),
  );
  expect(context).toHaveLength(2 * CONTEXT_EXCHANGES);
  expect(context.at(-2)).toMatch(/^199\?/);
  expect(context.join("").length).toBeLessThanOrEqual(15_000);
  expect(context.every((text) => text.isWellFormed())).toBe(true);
});

it("gesucht wird mit der Frage allein und zusammen mit der davor", () => {
  const user = (text: string) => ({ role: "user" as const, text });
  const assistant = { role: "assistant" as const, text: "3.650 Euro." };
  expect(searchTextsOf([user("Was verdient Lena?")])).toEqual([
    "Was verdient Lena?",
  ]);
  expect(
    searchTextsOf([
      user("Worum geht es?"),
      { role: "assistant", text: null },
      user("Was verdient Lena?"),
      assistant,
      user("Und Tom?"),
    ]),
  ).toEqual(["Und Tom?", "Was verdient Lena?\nUnd Tom?"]);
});
