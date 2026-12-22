import type { SupabaseClient } from "@supabase/supabase-js";
import type { OwnNotebooks } from "../application/ports";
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
}
