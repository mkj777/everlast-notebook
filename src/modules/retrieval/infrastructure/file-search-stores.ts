import { ApiError, GoogleGenAI } from "@google/genai";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { OldStores } from "../application/ports";

const REQUEST_MS = 20_000;
const FORBIDDEN = 403;
const NOT_FOUND = 404;

/** Löscht nur noch. Braucht die Rechte des Servers: Nutzer dürfen den Namen des Stores nicht ändern. */
export class FileSearchStores implements OldStores {
  constructor(
    private readonly admin: SupabaseClient,
    private readonly apiKey: string,
  ) {}

  /** Erst beim Löschen, das kommt selten vor. */
  private get stores() {
    return new GoogleGenAI({
      apiKey: this.apiKey,
      httpOptions: { timeout: REQUEST_MS },
    }).fileSearchStores;
  }

  async find(notebookId: string): Promise<string | null> {
    const { data } = await this.admin
      .from("notebooks")
      .select("file_search_store")
      .eq("id", notebookId)
      .maybeSingle()
      .throwOnError();
    return data?.file_search_store ?? null;
  }

  deleteStore(name: string): Promise<void> {
    return ignoreMissing(this.stores.delete({ name, config: { force: true } }));
  }

  deleteDocument(name: string): Promise<void> {
    return ignoreMissing(
      this.stores.documents.delete({
        name,
        config: { force: true },
      }),
    );
  }
}

async function ignoreMissing(call: Promise<unknown>) {
  try {
    await call;
  } catch (error) {
    if (!isMissing(error)) throw error;
  }
}

/**
 * Gelöschte Stores meldet Google mit 404, unbekannte mit 403 und „or it may not exist“. Beides darf niemanden
 * daran hindern, seine Datei zu löschen. Ein gesperrter Schlüssel ist auch ein 403, zählt hier aber nicht.
 */
const isMissing = (error: unknown) =>
  error instanceof ApiError &&
  (error.status === NOT_FOUND ||
    (error.status === FORBIDDEN && error.message.includes("may not exist")));
