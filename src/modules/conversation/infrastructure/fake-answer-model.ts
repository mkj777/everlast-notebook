import { AnswerModelError, type AnswerModel } from "../application/ports";

const TEXT =
  "Die Rückgabe dauert höchstens 14 Tage. Danach gilt der volle Preis.";
const QUOTES = [
  "Allgemeines zum Vertrag. Die Rückgabe ist innerhalb von 14 Tagen möglich.",
  "Nach Ablauf der Frist gilt der volle Preis.",
];

/**
 * Antwortet ohne Schlüssel und Netz, meist dasselbe. Ein Wort in der Frage wählt einen anderen Ausgang:
 * „Mindestlohn“ steht nicht in den Quellen, „überlastet“ scheitert beim ersten Mal, „Guthaben“ jedes Mal,
 * „langsam“ braucht drei Sekunden, „erfunden“ zitiert eine Quelle, die es nicht gibt. „dort“ sucht das Thema
 * im Verlauf: Ging es vorher um das Zurückgeben, kommt die Stelle zu den Kosten, sonst nichts. „Welche
 * Dateien“ wiederholt den Überblick.
 */
export class FakeAnswerModel implements AnswerModel {
  private readonly failed = new Set<string>();

  async answer(input: Parameters<AnswerModel["answer"]>[0]) {
    const question = input.turns.at(-1)?.text ?? "";
    if (question.includes("langsam"))
      await new Promise((resolve) => setTimeout(resolve, 3_000));
    if (question.includes("Mindestlohn")) return null;
    if (question.includes("Guthaben"))
      throw new AnswerModelError("unavailable");
    if (question.includes("überlastet")) {
      const key = `${input.passages[0]!.sourceId} ${question}`;
      if (!this.failed.has(key)) {
        this.failed.add(key);
        throw new AnswerModelError("overloaded");
      }
    }
    if (question.includes("dort")) {
      const topic = input.turns
        .slice(0, -1)
        .some(({ role, text }) => role === "user" && /zurückgeb/i.test(text));
      if (!topic) return null;
      const text = "Die Rücksendung kostet 5 Euro.";
      const quotedText = "Für die Rücksendung berechnen wir 5 Euro.";
      return {
        text,
        citations: [
          {
            sourceId: input.passages[0]!.sourceId,
            page: 2,
            quotedText,
            start: 0,
            end: text.length - 1,
          },
        ],
      };
    }
    if (question.includes("Welche Dateien"))
      return {
        text: input.overview,
        citations: [
          {
            sourceId: input.passages[0]!.sourceId,
            page: 1,
            quotedText: QUOTES[0]!,
            start: 0,
            end: input.overview.length,
          },
        ],
      };
    const sourceId = question.includes("erfunden")
      ? crypto.randomUUID()
      : input.passages[0]!.sourceId;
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
