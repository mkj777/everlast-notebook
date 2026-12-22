import { ApiError, GoogleGenAI } from "@google/genai";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { OldStores } from "../application/ports";

const REQUEST_MS = 20_000;
const NOT_FOUND = 404;

/** Löscht nur noch. Braucht die Rechte des Servers: Nutzer dürfen den Namen des Stores nicht ändern. */
export class FileSearchStores implements OldStores {
  private readonly ai: GoogleGenAI;

  constructor(
    private readonly admin: SupabaseClient,
    apiKey: string,
  ) {
    this.ai = new GoogleGenAI({
      apiKey,
      httpOptions: { timeout: REQUEST_MS },
    });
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
    return ignoreMissing(
      this.ai.fileSearchStores.delete({ name, config: { force: true } }),
    );
  }

  deleteDocument(name: string): Promise<void> {
    return ignoreMissing(
      this.ai.fileSearchStores.documents.delete({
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
    if (!(error instanceof ApiError && error.status === NOT_FOUND)) throw error;
  }
}
