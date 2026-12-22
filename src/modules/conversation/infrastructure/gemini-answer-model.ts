import { GoogleGenAI } from "@google/genai";
import { AnswerModelError, type AnswerModel } from "../application/ports";
import type { Turn } from "../domain/context";
import { NO_MATCH, NO_MATCH_BEFORE, SYSTEM_PROMPT } from "./answer-prompt";

const MODEL = "gemini-3.5-flash-lite";
/** Einzelne Anfragen hingen bei der Messung (ADR 002). Der Rest der 60 s der Route gehört der Datenbank. */
const ANSWER_MS = 45_000;
const RETRY_AFTER_MS = 2_000;

/**
 * Eine Frage soll nicht beliebig viel kosten. Die längste Antwort der Messung, eine Liste mit 45 Einträgen,
 * hatte 2.700 Tokens.
 */
const MAX_OUTPUT_TOKENS = 4096;

const PAYMENT_REQUIRED = 402;
const TOO_MANY_REQUESTS = 429;
const UNAVAILABLE = 503;

/** Gemini mit File Search. Was dabei zu beachten ist, steht in docs/decisions/001-retrieval.md. */
export class GeminiAnswerModel implements AnswerModel {
  private readonly ai: GoogleGenAI;

  constructor(
    apiKey: string,
    private readonly timing = {
      answerMs: ANSWER_MS,
      retryAfterMs: RETRY_AFTER_MS,
    },
  ) {
    this.ai = new GoogleGenAI({ apiKey });
  }

  async answer(input: { store: string; sourceIds: string[]; turns: Turn[] }) {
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

  private async withSecondTry(
    input: { store: string; sourceIds: string[]; turns: Turn[] },
    signal: AbortSignal,
  ) {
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
    {
      store,
      sourceIds,
      turns,
    }: { store: string; sourceIds: string[]; turns: Turn[] },
    signal: AbortSignal,
  ) {
    const { steps, status } = await this.ai.interactions.create(
      {
        model: MODEL,
        // Sonst speichert Google Frage und Antwort einen Tag lang.
        store: false,
        // Eine Frage ist eine Anfrage, so rechnet auch das Limit.
        automatic_continuation: false,
        system_instruction: SYSTEM_PROMPT,
        input: turns.map(({ role, text }) => ({
          type:
            role === "user"
              ? ("user_input" as const)
              : ("model_output" as const),
          content: [{ type: "text" as const, text: text ?? NO_MATCH_BEFORE }],
        })),
        tools: [
          {
            type: "file_search",
            file_search_store_names: [store],
            metadata_filter: sourceIds
              .map((id) => `source_id="${id}"`)
              .join(" OR "),
          },
        ],
        generation_config: {
          thinking_level: "low",
          max_output_tokens: MAX_OUTPUT_TOKENS,
        },
      },
      { signal, maxRetries: 0 },
    );
    const found = read(
      steps
        .flatMap((step) =>
          step.type === "model_output" ? (step.content ?? []) : [],
        )
        .filter((block) => block.type === "text"),
    );
    // Am Limit bricht der Text mitten im Satz ab. Das soll man sehen.
    return found && status === "incomplete"
      ? { ...found, text: `${found.text.trimEnd()} …` }
      : found;
  }
}

type TextBlock = {
  text?: string;
  annotations?: {
    type: string;
    start_index?: number;
    end_index?: number;
    page_number?: number;
    source?: string;
    custom_metadata?: Record<string, unknown>;
  }[];
};

/** Der Text aller Blöcke und die Zitate darin, mit Positionen im ganzen Text. */
function read(blocks: TextBlock[]) {
  let text = "";
  const citations = [];
  for (const block of blocks) {
    const own = block.text ?? "";
    for (const annotation of block.annotations ?? []) {
      // Es gibt auch `url_citation` auf Webseiten, aus denen das Modell sein Wissen hat. Das sind keine Belege.
      if (annotation.type !== "file_citation") continue;
      const sourceId = annotation.custom_metadata?.source_id;
      citations.push({
        sourceId: typeof sourceId === "string" ? sourceId : null,
        page: annotation.page_number ?? null,
        quotedText: annotation.source ?? "",
        start: text.length + charactersIn(own, annotation.start_index ?? 0),
        end: text.length + charactersIn(own, annotation.end_index ?? Infinity),
      });
    }
    text += own;
  }
  return text.includes(NO_MATCH) ? null : { text, citations };
}

/** Google zählt in Bytes, JavaScript in Zeichen: „ä“ sind zwei Bytes und ein Zeichen, „🙂“ vier und zwei. */
function charactersIn(text: string, bytes: number): number {
  return new TextDecoder().decode(
    new TextEncoder().encode(text).slice(0, bytes),
  ).length;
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
