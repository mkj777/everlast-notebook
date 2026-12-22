import { ApiError, GoogleGenAI } from "@google/genai";
import {
  NO_MATCH as NOT_FOUND,
  NO_MATCH_BEFORE,
  overviewTurn,
  SYSTEM_PROMPT,
} from "../../src/modules/conversation/infrastructure/answer-prompt.ts";
import {
  excerptOf,
  parseSummary,
} from "../../src/modules/sources/domain/summary.ts";
import {
  SUMMARY_PROMPT,
  SUMMARY_SCHEMA,
} from "../../src/modules/sources/infrastructure/summary-prompt.ts";
import { loadApiKey } from "./key.ts";

export type Mode = "text" | "json";
/** `null`: Die Frage davor blieb ohne Antwort. */
export type Turn = { role: "user" | "model"; text: string | null };
export type Citation = { sourceId: string; page: number | null; text: string };
export type Answer = {
  found: boolean;
  text: string;
  citations: Citation[];
  tokens: number;
  ms: number;
  retries: number;
};

export const ai = new GoogleGenAI({ apiKey: loadApiKey() });

const RULES =
  "Beantworte die Frage ausschließlich mit den Quellen aus File Search. Nutze kein eigenes Wissen. " +
  "Antworte kurz und in der Sprache der Frage. Steht die Antwort nicht in den Quellen, ";
const SYSTEM: Record<Mode, string> = {
  // Genau der Prompt der App. Schon ein Halbsatz mehr kann die Zitate kosten.
  text: SYSTEM_PROMPT,
  json: `${RULES}setze found auf false und lass answer leer.`,
};
const SCHEMA = {
  type: "object",
  properties: { found: { type: "boolean" }, answer: { type: "string" } },
  required: ["found", "answer"],
};

/** Meldungen zu Limits, je Text einmal. So steht das Kontingent im Ergebnis, auch wenn der neue Versuch gelingt. */
export const limits = new Set<string>();

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Lädt ein PDF in den Store und wartet, bis es durchsuchbar ist. */
export async function importPdf(
  store: string,
  sourceId: string,
  file: string,
  chunkTokens?: number,
) {
  const start = Date.now();
  let op = await ai.fileSearchStores.uploadToFileSearchStore({
    file,
    fileSearchStoreName: store,
    config: {
      displayName: `${sourceId}.pdf`,
      mimeType: "application/pdf",
      customMetadata: [{ key: "source_id", stringValue: sourceId }],
      ...(chunkTokens && {
        chunkingConfig: {
          whiteSpaceConfig: {
            maxTokensPerChunk: chunkTokens,
            maxOverlapTokens: Math.round(chunkTokens / 10),
          },
        },
      }),
    },
  });
  while (!op.done) {
    if (Date.now() - start > 280_000)
      throw new Error(`Import von ${sourceId} dauert länger als 280 s`);
    await sleep(1000);
    op = await ai.operations.get({ operation: op });
  }
  if (op.error)
    throw new Error(`Import von ${sourceId}: ${JSON.stringify(op.error)}`);
  return { document: op.response!.documentName!, ms: Date.now() - start };
}

/** Mit Abrechnung sind 4.000 Anfragen pro Minute erlaubt (ADR 002). Der Abstand verhindert nur einen Stoß. */
const GAP_MS = 250;
const nextSlot = new Map<string, number>();
async function pace(model: string) {
  const slot = Math.max(Date.now(), nextSlot.get(model) ?? 0);
  nextSlot.set(model, slot + GAP_MS);
  await sleep(slot - Date.now());
}

/** Wiederholt bei Minutenlimit, Zeitüberschreitung und Serverfehlern. Ein erschöpftes Tageslimit bricht sofort ab. */
async function withRetry<T>(
  call: () => Promise<T>,
): Promise<{ value: T; retries: number }> {
  for (let retries = 0; ; retries++) {
    try {
      return { value: await call(), retries };
    } catch (error) {
      const status = (error as Partial<ApiError>).status;
      const message = String((error as Error).message);
      if (status === 429) limits.add(message.replace(/ Please retry.*/s, ""));
      const timeout = /timed? ?out/i.test(message);
      const transient =
        status === 429
          ? !/per ?day/i.test(message)
          : timeout || (status !== undefined && status >= 500);
      if (!transient || retries === 3) throw error;
      const seconds = Number(
        /retry in ([\d.]+)s/i.exec(message)?.[1] ?? 5 * 2 ** retries,
      );
      await sleep(Math.min(seconds + 1, 60) * 1000);
    }
  }
}

/** Fasst zusammen wie `GeminiSummaryModel` in der App. */
export async function summarizePdf(text: string) {
  const start = Date.now();
  const { value: result } = await withRetry(() =>
    ai.interactions.create(
      {
        model: "gemini-3.5-flash-lite",
        store: false,
        system_instruction: SUMMARY_PROMPT,
        input: [
          {
            type: "user_input",
            content: [{ type: "text", text: excerptOf(text) }],
          },
        ],
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: SUMMARY_SCHEMA,
        },
        generation_config: { thinking_level: "low", max_output_tokens: 2048 },
      },
      { timeout: 20_000, maxRetries: 0 },
    ),
  );
  const json = result.steps
    .flatMap((step) =>
      step.type === "model_output" ? (step.content ?? []) : [],
    )
    .map((block) => (block.type === "text" ? block.text : ""))
    .join("");
  const { summary, topic, title } = JSON.parse(json) as Record<string, string>;
  return {
    title: title!,
    summary: parseSummary({ text: summary!, topic: topic!, title: title! })!,
    tokens: result.usage?.total_tokens ?? 0,
    ms: Date.now() - start,
  };
}

export async function ask(
  store: string,
  model: string,
  mode: Mode,
  question: string,
  history: Turn[],
  sourceIds: string[],
  overview: string,
  prompt = SYSTEM[mode],
): Promise<Answer> {
  await pace(model);
  const start = Date.now();
  const { value: result, retries } = await withRetry(() =>
    ai.interactions.create(
      {
        model,
        store: false,
        system_instruction: prompt,
        input: [
          ...(overview
            ? [{ role: "user" as const, text: overviewTurn(overview) }]
            : []),
          ...history,
          { role: "user" as const, text: question },
        ].map((turn) => ({
          type:
            turn.role === "user"
              ? ("user_input" as const)
              : ("model_output" as const),
          content: [
            { type: "text" as const, text: turn.text ?? NO_MATCH_BEFORE },
          ],
        })),
        tools: [
          {
            type: "file_search",
            file_search_store_names: [store],
            // Wie in der App, die damit nur in bereiten Quellen sucht.
            metadata_filter: sourceIds
              .map((id) => `source_id="${id}"`)
              .join(" OR "),
          },
        ],
        generation_config: { thinking_level: "low" },
        ...(mode === "json" && {
          response_format: {
            type: "text" as const,
            mime_type: "application/json" as const,
            schema: SCHEMA,
          },
        }),
      },
      { timeout: 45_000, maxRetries: 0 },
    ),
  );

  const blocks = (result.steps ?? [])
    .flatMap((step) =>
      step.type === "model_output" ? (step.content ?? []) : [],
    )
    .filter((block) => block.type === "text");
  const raw = blocks.map((block) => block.text).join("");
  const citations = blocks
    .flatMap((block) => block.annotations ?? [])
    .filter((annotation) => annotation.type === "file_citation")
    .map((citation) => ({
      sourceId: String(citation.custom_metadata?.source_id ?? "?"),
      page: citation.page_number ?? null,
      text: citation.source ?? "",
    }));

  let said = !raw.includes(NOT_FOUND);
  let text = raw;
  if (mode === "json") {
    const parsed = JSON.parse(raw) as { found: boolean; answer: string };
    said = parsed.found;
    text = parsed.answer;
  }
  // Regel der App (PRD FR-9): Ohne Beleg keine Antwort.
  return {
    found: said && citations.length > 0,
    text,
    citations,
    tokens: result.usage?.total_tokens ?? 0,
    ms: Date.now() - start,
    retries,
  };
}
