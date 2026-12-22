/** Steht genauso in der Datenbank, siehe supabase/migrations/20261222180000_questions.sql. */
export const MAX_QUESTION_LENGTH = 1000;

/** Ohne Zeichen, die Postgres nicht speichern kann. */
export const storable = (text: string) =>
  text.replaceAll("\0", " ").toWellFormed();

export function parseQuestion(
  raw: string,
): { question: string } | { error: "empty" | "too_long" } {
  const question = storable(raw).trim();
  if (!question) return { error: "empty" };
  if (question.length > MAX_QUESTION_LENGTH) return { error: "too_long" };
  return { question };
}
