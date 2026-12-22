import {
  AnswerModelError,
  type AnswerModel,
  type Turn,
} from "../application/ports";

const TEXT =
  "Die Rückgabe dauert höchstens 14 Tage. Danach gilt der volle Preis.";
const QUOTES = [
  "Allgemeines zum Vertrag. Die Rückgabe ist innerhalb von 14 Tagen möglich.",
  "Nach Ablauf der Frist gilt der volle Preis.",
];

/**
 * Antwortet ohne Schlüssel und Netz, immer dasselbe. Ein Wort in der Frage wählt einen anderen Ausgang:
 * „Mindestlohn“ steht nicht in den Quellen, „überlastet“ scheitert beim ersten Mal, „Guthaben“
 * jedes Mal, „langsam“ braucht drei Sekunden, „erfunden“ zitiert eine Quelle, die es nicht gibt.
 */
export class FakeAnswerModel implements AnswerModel {
  private readonly failed = new Set<string>();

  async answer(input: { store: string; sourceIds: string[]; turns: Turn[] }) {
    const question = input.turns.at(-1)?.text ?? "";
    if (question.includes("langsam"))
      await new Promise((resolve) => setTimeout(resolve, 3_000));
    if (question.includes("Mindestlohn")) return null;
    if (question.includes("Guthaben"))
      throw new AnswerModelError("unavailable");
    if (question.includes("überlastet")) {
      const key = `${input.store} ${question}`;
      if (!this.failed.has(key)) {
        this.failed.add(key);
        throw new AnswerModelError("overloaded");
      }
    }
    const sourceId = question.includes("erfunden")
      ? crypto.randomUUID()
      : input.sourceIds[0]!;
    const first = TEXT.indexOf(".");
    return {
      text: TEXT,
      citations: [
        { sourceId, page: 1, quotedText: QUOTES[0]!, start: 0, end: first },
        {
          sourceId,
          page: 1,
          quotedText: QUOTES[1]!,
          start: first + 2,
          end: TEXT.length - 1,
        },
      ],
    };
  }
}
