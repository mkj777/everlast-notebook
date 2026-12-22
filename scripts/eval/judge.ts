import type { Answer } from "@/modules/conversation/domain/exchange";
import type { Question } from "./questions.ts";
import type { Row } from "./report.ts";

/** Jede Zahl ab 13 in einer Aussage muss in den Abschnitten stehen, die sie belegen. Kleine stehen oft als Wort da. */
function unsupportedNumbers(answer: Extract<Answer, { kind: "answer" }>) {
  const numbers = (text: string) =>
    (text.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/[.,]/g, ""));
  const ends = [
    ...new Set(answer.citations.flatMap(({ positions }) => positions)),
  ].sort((a, b) => a - b);
  return ends.flatMap((end, index) => {
    const claim = answer.text.slice(ends[index - 1] ?? 0, end);
    const evidence = new Set(
      answer.citations
        .filter(({ positions }) => positions.includes(end))
        .flatMap(({ quotedText }) => numbers(quotedText)),
    );
    return numbers(claim).filter((n) => Number(n) > 12 && !evidence.has(n));
  });
}

const count = (text: string, words: RegExp) => text.match(words)?.length ?? 0;
const isEnglish = (text: string) =>
  count(text, /\b(the|and|is|are|of|to|for|what|how|which|who)\b/gi) >
  count(
    text,
    /\b(der|die|das|und|ist|sind|von|zu|für|was|wie|welche|wer|ein|eine)\b/gi,
  );

export function judge(
  question: Question,
  answer: Answer,
): Omit<Row, "run" | "ms" | "usd"> {
  const base = { id: question.id, kind: question.kind, group: question.group };
  if (answer.kind !== "answer")
    return {
      ...base,
      outcome: answer.kind === "error" ? answer.error : "abgelehnt",
      ok: answer.kind === "no_match" && !question.need,
      cited: [],
      text: "",
    };
  const { need, facts, never } = question;
  const cites = (file: string, pages: number[] | null) =>
    answer.citations.some(
      ({ sourceId, page }) =>
        sourceId === file && (!pages || pages.includes(page)),
    );
  const needed = Object.entries(need ?? {});
  const files = needed.every(([file]) => cites(file, null));
  const pages = needed.every(([file, expected]) => cites(file, expected));
  const content =
    facts.every((fact) => fact.test(answer.text)) && !never?.test(answer.text);
  // Ganz kurze Texte wie „39 Euro“ haben keine erkennbare Sprache.
  const language =
    answer.text.length < 60 ||
    isEnglish(question.question) === isEnglish(answer.text);
  return {
    ...base,
    outcome: "beantwortet",
    ok: need !== null && files && pages && content && language,
    language,
    files,
    pages,
    content,
    unsupported: unsupportedNumbers(answer),
    cited: [
      ...new Set(
        answer.citations.map(({ sourceId, page }) => `${sourceId}:${page}`),
      ),
    ],
    text: answer.text,
  };
}
