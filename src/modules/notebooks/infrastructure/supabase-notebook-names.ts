import type { SupabaseClient } from "@supabase/supabase-js";
import type { NotebookNames } from "../application/suggest-title";
import { DEFAULT_TITLE } from "../domain/title";

/** Mit den Rechten des Servers. Wem das Notebook gehört, hat der Anwendungsfall vorher geprüft. */
export class SupabaseNotebookNames implements NotebookNames {
  constructor(private readonly admin: SupabaseClient) {}

  async nameOnce(notebookId: string, title: string): Promise<void> {
    await this.admin
      .from("notebooks")
      .update({ title })
      .eq("id", notebookId)
      .eq("title", DEFAULT_TITLE)
      // Setzt die Datenbank bei jeder Änderung des Titels.
      .eq("named", false)
      .throwOnError();
  }
}
