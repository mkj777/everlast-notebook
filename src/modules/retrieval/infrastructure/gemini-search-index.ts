import { ApiError, GoogleGenAI } from "@google/genai";
import {
  SearchIndexError,
  type SearchIndex,
  type SearchIndexFailure,
} from "../application/search-index";

/** Gemessen sind 25 s für 325 Seiten. Der Rest der 300 s auf Vercel gehört dem Herunterladen und Prüfen. */
const IMPORT_MS = 230_000;
const REQUEST_MS = 20_000;
const POLL_MS = 1_000;

const NOT_FOUND = 404;
const PAYMENT_REQUIRED = 402;
const TOO_MANY_REQUESTS = 429;
/** `RESOURCE_EXHAUSTED` in der Zählung von gRPC, so meldet es ein laufender Import. */
const GRPC_RESOURCE_EXHAUSTED = 8;
/** Leeres Guthaben und erreichtes Ausgabenlimit. Beim Limit unterscheidet nur der Text (ADR 002). */
const OUT_OF_MONEY = /prepayment credits|spending cap/i;

/** Gemini File Search. Was beim Bauen zu beachten war, steht in docs/decisions/001-retrieval.md. */
export class GeminiSearchIndex implements SearchIndex {
  private readonly ai: GoogleGenAI;

  constructor(
    apiKey: string,
    private readonly importMs = IMPORT_MS,
  ) {
    this.ai = new GoogleGenAI({
      apiKey,
      httpOptions: { timeout: REQUEST_MS },
    });
  }

  createStore() {
    return attempt(async () => {
      const store = await this.ai.fileSearchStores.create({});
      return required(store.name);
    });
  }

  importPdf(input: { store: string; sourceId: string; pdf: Blob }) {
    const signal = AbortSignal.timeout(this.importMs);
    // Das SDK gibt das Signal beim Hochladen der Datei nicht weiter. Deshalb endet auch das Warten damit.
    const expired = new Promise<never>((_resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason));
    });
    return attempt(() =>
      Promise.race([this.uploadAndWait(input, signal), expired]),
    );
  }

  findDocuments(store: string, sourceId: string) {
    return attempt(async () => {
      const names: string[] = [];
      const documents = await this.ai.fileSearchStores.documents.list({
        parent: store,
      });
      for await (const { name, customMetadata } of documents) {
        const belongs = customMetadata?.some(
          ({ key, stringValue }) =>
            key === "source_id" && stringValue === sourceId,
        );
        if (name && belongs) names.push(name);
      }
      return names;
    });
  }

  deleteDocument(name: string) {
    return attempt(() =>
      ignoreMissing(
        this.ai.fileSearchStores.documents.delete({
          name,
          config: { force: true },
        }),
      ),
    );
  }

  deleteStore(name: string) {
    return attempt(() =>
      ignoreMissing(
        this.ai.fileSearchStores.delete({ name, config: { force: true } }),
      ),
    );
  }

  private async uploadAndWait(
    { store, sourceId, pdf }: { store: string; sourceId: string; pdf: Blob },
    signal: AbortSignal,
  ) {
    let operation = await this.ai.fileSearchStores.uploadToFileSearchStore({
      fileSearchStoreName: store,
      file: pdf,
      config: {
        // Den Dateinamen braucht Google nicht.
        displayName: `${sourceId}.pdf`,
        mimeType: "application/pdf",
        customMetadata: [{ key: "source_id", stringValue: sourceId }],
        httpOptions: { timeout: this.importMs },
      },
    });
    while (!operation.done) {
      await new Promise((resolve) => setTimeout(resolve, POLL_MS));
      signal.throwIfAborted();
      operation = await this.ai.operations.get({ operation });
    }
    if (operation.error)
      throw new SearchIndexError(classifyImport(operation.error), {
        cause: operation.error,
      });
    return required(operation.response?.documentName);
  }
}

function required(name: string | undefined): string {
  if (!name) throw new Error("Google hat keinen Namen zurückgegeben");
  return name;
}

async function ignoreMissing(call: Promise<unknown>) {
  try {
    await call;
  } catch (error) {
    if (!(error instanceof ApiError && error.status === NOT_FOUND)) throw error;
  }
}

async function attempt<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (error) {
    if (error instanceof SearchIndexError) throw error;
    throw new SearchIndexError(classify(error), { cause: error });
  }
}

/** Der Fehler eines laufenden Imports. Er kommt mit HTTP 200. */
function classifyImport({
  code,
  message,
}: Record<string, unknown>): SearchIndexFailure {
  if (OUT_OF_MONEY.test(String(message))) return "unavailable";
  return code === GRPC_RESOURCE_EXHAUSTED ? "limit" : "failed";
}

function classify(error: unknown): SearchIndexFailure {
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
