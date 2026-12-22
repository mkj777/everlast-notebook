import type { AskRefusal } from "@/modules/conversation/application/ask-question";
import type { QuestionInput } from "@/modules/conversation/application/ports";
import type { Exchange } from "@/modules/conversation/domain/exchange";
import { call } from "./source-api";

/** Die Aufrufe aus dem Browser. Ist der Server nicht zu erreichen, werfen sie. */

export async function fetchExchanges(
  notebookId: string,
): Promise<Exchange[] | null> {
  const response = await call(`/api/notebooks/${notebookId}/messages`);
  return response.ok ? response.json() : null;
}

/** Kehrt erst mit der Antwort zurück. */
export async function ask(
  notebookId: string,
  input: QuestionInput,
): Promise<Exchange | { refused: AskRefusal }> {
  const response = await call(`/api/notebooks/${notebookId}/messages`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (response.ok) return response.json();
  const body = await response.json().catch(() => null);
  const refused = REFUSALS.find((refusal) => refusal === body?.error);
  if (!refused) throw new Error(`Server antwortet ${response.status}`);
  return { refused };
}

/** Wirft, wenn der Verlauf noch da ist. */
export async function clearExchanges(notebookId: string): Promise<void> {
  const response = await call(`/api/notebooks/${notebookId}/messages`, {
    method: "DELETE",
  });
  if (!response.ok) throw new Error(`Server antwortet ${response.status}`);
}

const REFUSALS: AskRefusal[] = [
  "empty",
  "too_long",
  "not_found",
  "busy",
  "no_sources",
  "user_limit",
  "app_limit",
];
