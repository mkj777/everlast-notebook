import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  ListedNotebook,
  NotebookRecords,
  OwnNotebooks,
} from "../application/ports";
import type { Notebook } from "../domain/notebook";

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

  async list(): Promise<ListedNotebook[]> {
    const { data } = await this.session
      .from("notebooks")
      .select(
        "id, title, updated_at, sources(id, status, created_at), messages(content, created_at)",
      )
      .order("created_at", { referencedTable: "sources" })
      .order("id", { referencedTable: "sources" })
      // Von jedem Notebook nur die letzte Frage.
      .eq("messages.role", "user")
      .order("id", { referencedTable: "messages", ascending: false })
      .limit(1, { referencedTable: "messages" })
      .overrideTypes<
        {
          id: string;
          title: string;
          updated_at: string;
          sources: { id: string; status: string; created_at: string }[];
          messages: { content: string; created_at: string }[];
        }[],
        { merge: false }
      >()
      .throwOnError();
    return data.map(({ id, title, updated_at, sources, messages }) => ({
      id,
      title,
      changedAt: new Date(updated_at),
      sources: sources.map((source) => ({
        id: source.id,
        ready: source.status === "ready",
        createdAt: new Date(source.created_at),
      })),
      lastQuestion: messages[0]
        ? {
            text: messages[0].content,
            askedAt: new Date(messages[0].created_at),
          }
        : null,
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
      .select("sources(storage_path)")
      .maybeSingle<{ sources: { storage_path: string }[] }>()
      .throwOnError();
    return data?.sources.map((source) => source.storage_path) ?? [];
  }
}
