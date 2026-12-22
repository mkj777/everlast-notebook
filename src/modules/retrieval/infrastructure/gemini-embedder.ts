import { ApiError, GoogleGenAI, type HttpOptions } from "@google/genai";
import {
  RetrievalError,
  type Embedder,
  type RetrievalFailure,
} from "../application/ports";

const MODEL = "gemini-embedding-001";
/** So viele Zahlen hat ein Vektor. Steht genauso in der Datenbank. */
export const DIMENSIONS = 768;
/** Mehr Texte nimmt Google pro Anfrage nicht an. */
const BATCH = 100;
const PARALLEL = 4;

/** Bei 429 und 503 noch zweimal. Ein Handbuch mit 300 Seiten braucht zehn Anfragen, eine davon kann haken. */
const PATIENT = { timeout: 20_000, retryOptions: { attempts: 3 } };
/** Auf eine Antwort wartet jemand, und die ganze Frage hat 60 s. */
const QUICK = { timeout: 5_000, retryOptions: { attempts: 2 } };

const PAYMENT_REQUIRED = 402;
const TOO_MANY_REQUESTS = 429;
/** Leeres Guthaben und erreichtes Ausgabenlimit. Beim Limit unterscheidet nur der Text (ADR 002). */
const OUT_OF_MONEY = /prepayment credits|spending cap/i;

export class GeminiEmbedder implements Embedder {
  private readonly ai: GoogleGenAI;

  constructor(
    apiKey: string,
    private readonly options = { patient: PATIENT, quick: QUICK },
  ) {
    this.ai = new GoogleGenAI({ apiKey });
  }

  embedPassages(filename: string, texts: string[]) {
    return this.embed(
      texts.map((text) => `${filename}\n${text}`),
      "RETRIEVAL_DOCUMENT",
      this.options.patient,
    );
  }

  embedQuestions(texts: string[]) {
    return this.embed(texts, "RETRIEVAL_QUERY", this.options.quick);
  }

  private async embed(
    texts: string[],
    taskType: string,
    httpOptions: HttpOptions,
  ): Promise<number[][]> {
    const batches = Array.from(
      { length: Math.ceil(texts.length / BATCH) },
      (_, index) => texts.slice(index * BATCH, (index + 1) * BATCH),
    );
    const results: number[][][] = [];
    let next = 0;
    const work = async () => {
      while (next < batches.length) {
        const index = next++;
        results[index] = await this.request(
          batches[index]!,
          taskType,
          httpOptions,
        );
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, work));
    return results.flat();
  }

  private async request(
    contents: string[],
    taskType: string,
    httpOptions: HttpOptions,
  ) {
    try {
      const { embeddings } = await this.ai.models.embedContent({
        model: MODEL,
        contents,
        config: { taskType, outputDimensionality: DIMENSIONS, httpOptions },
      });
      const vectors = embeddings?.map(({ values }) => values ?? []) ?? [];
      if (
        vectors.length !== contents.length ||
        vectors.some(({ length }) => length !== DIMENSIONS)
      )
        throw new Error(
          "Google hat nicht für jeden Text einen Vektor geliefert",
        );
      return vectors;
    } catch (error) {
      throw new RetrievalError(classify(error), { cause: error });
    }
  }
}

function classify(error: unknown): RetrievalFailure {
  const { name, message } = error as Error;
  if (error instanceof ApiError) {
    if (error.status === PAYMENT_REQUIRED || OUT_OF_MONEY.test(message))
      return "unavailable";
    if (error.status === TOO_MANY_REQUESTS) return "limit";
  }
  return /TimeoutError|AbortError/.test(name) || /timed? ?out/i.test(message)
    ? "timeout"
    : "failed";
}
