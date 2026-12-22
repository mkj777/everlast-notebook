import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import type { SummaryModel } from "../application/ports";
import { SUMMARY_PROMPT, SUMMARY_SCHEMA } from "./summary-prompt";

const MODEL = "gemini-3.5-flash-lite";
/** Gemessen sind ein bis drei Sekunden. Einzelne Anfragen hängen (ADR 002), dann hilft eine neue. */
const REQUEST_MS = 20_000;
const RETRIES = 2;
/**
 * Für alle Versuche zusammen. Die Route, die nachholt, endet nach 60 s, und davor liest sie das PDF
 * (bis zu 20 s). Sonst bliebe die Zusammenfassung auf „running“ stehen.
 */
const SUMMARY_MS = 30_000;
/** Gebraucht werden rund 200. Der Rest ist Platz zum Nachdenken. */
const MAX_OUTPUT_TOKENS = 2048;

const Answer = z.object({
  summary: z.string(),
  topic: z.string(),
  title: z.string(),
});

/** Eine Anfrage ohne File Search. Deshalb darf die Antwort hier JSON sein, Zitate gibt es keine (ADR 001). */
export class GeminiSummaryModel implements SummaryModel {
  private readonly ai: GoogleGenAI;

  constructor(
    apiKey: string,
    private readonly timing = { requestMs: REQUEST_MS, summaryMs: SUMMARY_MS },
  ) {
    this.ai = new GoogleGenAI({ apiKey });
  }

  async summarize(text: string) {
    const signal = AbortSignal.timeout(this.timing.summaryMs);
    // Das SDK kann das Signal bei einer Garbage Collection verlieren, dann hinge die Anfrage weiter.
    const expired = new Promise<never>((_resolve, reject) =>
      signal.addEventListener("abort", () => reject(signal.reason)),
    );
    return Promise.race([this.request(text, signal), expired]);
  }

  private async request(text: string, signal: AbortSignal) {
    const { steps } = await this.ai.interactions.create(
      {
        model: MODEL,
        // Sonst speichert Google den Text (ADR 002).
        store: false,
        automatic_continuation: false,
        system_instruction: SUMMARY_PROMPT,
        input: [{ type: "user_input", content: [{ type: "text", text }] }],
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: SUMMARY_SCHEMA,
        },
        generation_config: {
          thinking_level: "low",
          max_output_tokens: MAX_OUTPUT_TOKENS,
        },
      },
      { signal, timeout: this.timing.requestMs, maxRetries: RETRIES },
    );
    const json = steps
      .flatMap((step) =>
        step.type === "model_output" ? (step.content ?? []) : [],
      )
      .map((block) => (block.type === "text" ? block.text : ""))
      .join("");
    const { summary, topic, title } = Answer.parse(JSON.parse(json));
    return { text: summary, topic, title };
  }
}
