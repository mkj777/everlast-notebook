import type { SupabaseClient } from "@supabase/supabase-js";
import type { NotebookStores } from "../application/notebook-index";

/** Braucht die Rechte des Servers: Nutzer dürfen den Namen des Stores nicht ändern. */
export class SupabaseNotebookStores implements NotebookStores {
  constructor(private readonly admin: SupabaseClient) {}

  async find(notebookId: string): Promise<string | null> {
    const { data } = await this.admin
      .from("notebooks")
      .select("file_search_store")
      .eq("id", notebookId)
      .maybeSingle()
      .throwOnError();
    return data?.file_search_store ?? null;
  }

  async claim(notebookId: string, store: string): Promise<string | null> {
    await this.admin
      .from("notebooks")
      .update({ file_search_store: store })
      .eq("id", notebookId)
      .is("file_search_store", null)
      .throwOnError();
    return this.find(notebookId);
  }
}
