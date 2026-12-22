import { GoogleGenAI } from "@google/genai";
import { AnswerModelError, type AnswerModel } from "../application/ports";
import {
  NO_MATCH,
  NO_MATCH_BEFORE,
  overviewTurn,
  passagesTurn,
  readCitations,
  SYSTEM_PROMPT,
} from "./answer-prompt";

const MODEL = "gemini-3.5-flash-lite";
/** Einzelne Anfragen hingen bei der Messung (ADR 002). Der Rest der 60 s der Route gehört der Datenbank. */
const ANSWER_MS = 45_000;
const RETRY_AFTER_MS = 2_000;

/**
 * Eine Frage soll nicht beliebig viel kosten. Die längste Antwort der Messung, eine Liste mit 45 Einträgen,
 * hatte 2.700 Tokens. Das Nachdenken zählt bei Google mit.
 */
const MAX_OUTPUT_TOKENS = 4096;

const PAYMENT_REQUIRED = 402;
const TOO_MANY_REQUESTS = 429;
const UNAVAILABLE = 503;

type Input = Parameters<AnswerModel["answer"]>[0];

/** Eine Anfrage mit den ausgewählten Abschnitten. Wie sie entstehen, steht in docs/decisions/001-retrieval.md. */
export class GeminiAnswerModel implements AnswerModel {
  private readonly ai: GoogleGenAI;

  constructor(
    apiKey: string,
    private readonly timing = {
      answerMs: ANSWER_MS,
      retryAfterMs: RETRY_AFTER_MS,
    },
    /** Mit `low` ist eine Frage um ein Viertel billiger, dafür fehlte öfter ein Beleg (ADR 001). */
    private readonly thinking: "low" | "medium" = "medium",
  ) {
    this.ai = new GoogleGenAI({ apiKey });
  }

  async answer(input: Input) {
    // Gilt für beide Versuche zusammen.
    const signal = AbortSignal.timeout(this.timing.answerMs);
    // Das SDK kann das Signal bei einer Garbage Collection verlieren, dann hinge die Anfrage weiter.
    const expired = new Promise<never>((_resolve, reject) =>
      signal.addEventListener("abort", () => reject(signal.reason)),
    );
    try {
      return await Promise.race([this.withSecondTry(input, signal), expired]);
    } catch (error) {
      throw new AnswerModelError(signal.aborted ? "timeout" : classify(error), {
        cause: error,
      });
    }
  }

  private async withSecondTry(input: Input, signal: AbortSignal) {
    const first = await this.request(input, signal).catch((error) => {
      // „High demand“ ist meist nach Sekunden vorbei.
      if (error?.status !== UNAVAILABLE) throw error;
      return "unavailable" as const;
    });
    if (first === "unavailable")
      await new Promise((resolve) =>
        setTimeout(resolve, this.timing.retryAfterMs),
      );
    // Manchmal fehlen einer richtigen Antwort alle Zitate. Ohne Beleg zeigt die App sie nicht.
    else if (!first || first.citations.length > 0) return first;
    signal.throwIfAborted();
    return this.request(input, signal);
  }

  private async request(
    { passages, overview, turns }: Input,
    signal: AbortSignal,
  ) {
    const { steps, status } = await this.ai.interactions.create(
      {
        model: MODEL,
        // Sonst speichert Google Frage und Antwort (ADR 002).
        store: false,
        // Eine Frage ist eine Anfrage, so rechnet auch das Limit.
        automatic_continuation: false,
        system_instruction: SYSTEM_PROMPT,
        input: [
          { role: "user" as const, text: passagesTurn(passages) },
          { role: "user" as const, text: overviewTurn(overview) },
          ...turns,
        ].map(({ role, text }) => ({
          type:
            role === "user"
              ? ("user_input" as const)
              : ("model_output" as const),
          content: [{ type: "text" as const, text: text ?? NO_MATCH_BEFORE }],
        })),
        generation_config: {
          thinking_level: this.thinking,
          max_output_tokens: MAX_OUTPUT_TOKENS,
        },
      },
      { signal, maxRetries: 0 },
    );
    const text = steps
      .flatMap((step) =>
        step.type === "model_output" ? (step.content ?? []) : [],
      )
      .map((block) => (block.type === "text" ? block.text : ""))
      .join("");
    if (text.includes(NO_MATCH)) return null;
    const found = readCitations(text, passages);
    // Am Limit bricht der Text mitten im Satz ab. Das soll man sehen.
    return status === "incomplete"
      ? { ...found, text: `${found.text.trimEnd()} …` }
      : found;
  }
}

function classify(error: unknown) {
  const { status, message } = error as { status?: number; message?: string };
  // Ein erreichtes Ausgabenlimit meldet Google wie das Minutenlimit, nur mit anderem Text (ADR 002).
  if (status === PAYMENT_REQUIRED || /spending cap/i.test(message ?? ""))
    return "unavailable";
  if (status === TOO_MANY_REQUESTS) return "limit";
  if (status === UNAVAILABLE) return "overloaded";
  return "failed";
}
