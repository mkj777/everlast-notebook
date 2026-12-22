import { expect, test } from "vitest";
import type {
  Answer,
  Exchange,
} from "../../src/modules/conversation/domain/exchange";
import { describeError, parseAddress } from "../../scripts/demo/access";
import { nextStep } from "../../scripts/demo/sample";

test("nimmt nur Adressen, an die ein Passwort darf", () => {
  expect(parseAddress(" app.example.com/login ")).toBe(
    "https://app.example.com",
  );
  expect(parseAddress("http://localhost:3000")).toBe("http://localhost:3000");
  for (const text of ["", "http://app.example.com", "https://", "a b"])
    expect(() => parseAddress(text)).toThrow();
});

test("Fehler nennen weder Adresse noch Zugangsdaten", () => {
  const access = {
    origin: "https://app.example.com",
    email: "a@example.com",
    password: 'ge"heim',
  };
  const text = describeError(
    new Error(
      'net::ERR an https://app.example.com/login (app.example.com), a%40example.com, a@example.com, fill("ge\\"heim") ge"heim\nCall log: ge"heim',
    ),
    access,
  );
  expect(text).toBe('net::ERR an ***/login (***), ***, ***, fill("***") ***');
});

const cited = (...pages: number[]): Answer => ({
  kind: "answer",
  text: "Antwort.",
  citations: pages.map((page) => ({
    sourceId: "s",
    page,
    quotedText: "q",
    excerpt: "q",
    positions: [8],
  })),
});
const QUESTIONS = [
  { text: "A?", pages: 2 },
  { text: "B?", pages: 0 },
];
const history = (...entries: [string, Answer | null][]): Exchange[] =>
  entries.map(([question, answer], id) => ({ id, question, answer }));
const next = (...entries: [string, Answer | null][]) =>
  nextStep(history(...entries), QUESTIONS, "s");

const A: [string, Answer] = ["A?", cited(4, 5)];
const B: [string, Answer] = ["B?", { kind: "no_match" }];
const FAILED: Answer = { kind: "error", error: "overloaded" };

test("der Beispielverlauf geht dort weiter, wo er aufgehört hat", () => {
  expect(next()).toEqual({ ask: "A?" });
  expect(next(A)).toEqual({ ask: "B?" });
  expect(next(A, B)).toBe("done");
  expect(next(["A?", null])).toBe("running");
});

test("was nicht zeigt, was es soll, beginnt von vorn", () => {
  expect(next(["A?", FAILED])).toBe("clear");
  expect(next(["A?", cited(4, 4)])).toBe("clear");
  expect(next(["A?", { kind: "no_match" }])).toBe("clear");
  expect(next(A, ["B?", cited(1)])).toBe("clear");
});

test("Belege auf eine entfernte Datei zählen nicht", () => {
  for (const sourceId of ["neu", undefined]) {
    expect(nextStep(history(A, B), QUESTIONS, sourceId)).toBe("clear");
    expect(nextStep(history(A, B, A), QUESTIONS, sourceId)).toBe("foreign");
  }
});

test("fremde Fragen bleiben unberührt", () => {
  const own: [string, Answer] = ["Eigene Frage?", cited(1)];
  expect(next(A, B, own)).toBe("done");
  expect(next(own)).toBe("foreign");
  expect(next(A, own)).toBe("foreign");
  expect(next(A, ["B?", FAILED], own)).toBe("foreign");
});
