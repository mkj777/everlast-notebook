import type { SupabaseClient } from "@supabase/supabase-js";
import type { NotebookRecords, OwnNotebooks } from "../application/ports";
import type { Notebook, NotebookSummary } from "../domain/notebook";

/** Mit der Session des Nutzers. Row Level Security entscheidet, was er sieht. */
export class SupabaseOwnNotebooks implements OwnNotebooks {
  constructor(private readonly session: SupabaseClient) {}

  async find(notebookId: string): Promise<Notebook | null> {
    const { data } = await this.session
      .from("notebooks")
      .select("id, title")
      .eq("id", notebookId)
      .maybeSingle<Notebook>()
      .throwOnError();
    return data;
  }

  async list(): Promise<NotebookSummary[]> {
    const { data } = await this.session
      .from("notebooks")
      .select("id, title, updated_at, sources(created_at)")
      .overrideTypes<
        {
          id: string;
          title: string;
          updated_at: string;
          sources: { created_at: string }[];
        }[],
        { merge: false }
      >()
      .throwOnError();
    return data.map(({ id, title, updated_at, sources }) => ({
      id,
      title,
      sourceCount: sources.length,
      // Eine neue Quelle ändert die Zeile des Notebooks nicht, zählt aber als Änderung.
      changedAt: new Date(
        Math.max(
          Date.parse(updated_at),
          ...sources.map(({ created_at }) => Date.parse(created_at)),
        ),
      ),
    }));
  }

  async create(title: string): Promise<string> {
    const { data } = await this.session
      .from("notebooks")
      .insert({ title })
      .select("id")
      .single<{ id: string }>()
      .throwOnError();
    return data.id;
  }

  async rename(notebookId: string, title: string): Promise<boolean> {
    const { data } = await this.session
      .from("notebooks")
      .update({ title })
      .eq("id", notebookId)
      .select("id")
      .throwOnError();
    return data.length > 0;
  }
}

/** Mit den Rechten des Servers. Wem das Notebook gehört, hat der Anwendungsfall vorher geprüft. */
export class SupabaseNotebookRecords implements NotebookRecords {
  constructor(private readonly admin: SupabaseClient) {}

  async remove(notebookId: string) {
    // Die Quellen verschwinden mit der Zeile. Die Antwort zeigt sie noch so, wie sie davor waren.
    const { data } = await this.admin
      .from("notebooks")
      .delete()
      .eq("id", notebookId)
      .select("file_search_store, sources(storage_path)")
      .maybeSingle<{
        file_search_store: string | null;
        sources: { storage_path: string }[];
      }>()
      .throwOnError();
    return {
      paths: data?.sources.map((source) => source.storage_path) ?? [],
      store: data?.file_search_store ?? null,
    };
  }
}
