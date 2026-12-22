import type { SupabaseClient } from "@supabase/supabase-js";
import type { OwnSummaries, SummaryRecords } from "../application/ports";
import type { StoredSummary, TitledSummary } from "../domain/summary";

type Row = {
  source_id: string;
  status: StoredSummary["state"]["status"];
  started_at: string;
  content: string | null;
  topic: string | null;
};

const toStoredSummary = (row: Row): StoredSummary => ({
  startedAt: new Date(row.started_at),
  state:
    row.status === "ready"
      ? { status: "ready", text: row.content ?? "", topic: row.topic ?? "" }
      : { status: row.status },
});

/** Mit der Session des Nutzers. Row Level Security entscheidet, was er sieht. */
export class SupabaseOwnSummaries implements OwnSummaries {
  constructor(private readonly session: SupabaseClient) {}

  async list(notebookId: string) {
    const { data } = await this.session
      .from("summaries")
      .select(
        "source_id, status, started_at, content, topic, sources!inner(notebook_id)",
      )
      .eq("sources.notebook_id", notebookId)
      .overrideTypes<Row[], { merge: false }>()
      .throwOnError();
    return new Map(data.map((row) => [row.source_id, toStoredSummary(row)]));
  }
}

const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";

/** Mit den Rechten des Servers. Wem die Quelle gehört, hat der Anwendungsfall vorher geprüft. */
export class SupabaseSummaryRecords implements SummaryRecords {
  constructor(private readonly admin: SupabaseClient) {}

  async start(
    sourceId: string,
    abandonedBefore: { running: Date; failed: Date },
  ): Promise<boolean> {
    const { error } = await this.admin
      .from("summaries")
      .insert({ source_id: sourceId });
    if (!error) return true;
    if (error.code === FOREIGN_KEY_VIOLATION) return false;
    if (error.code !== UNIQUE_VIOLATION) throw error;
    const abandoned = (["running", "failed"] as const).map(
      (status) =>
        `and(status.eq.${status},started_at.lt.${abandonedBefore[status].toISOString()})`,
    );
    const { data } = await this.admin
      .from("summaries")
      .update({ status: "running", started_at: new Date().toISOString() })
      .eq("source_id", sourceId)
      .or(abandoned.join(","))
      .select("source_id")
      .throwOnError();
    return data.length > 0;
  }

  async finish(sourceId: string, summary: TitledSummary | null): Promise<void> {
    await this.admin
      .from("summaries")
      .update(
        summary
          ? {
              status: "ready",
              content: summary.text,
              topic: summary.topic,
              title: summary.title,
            }
          : { status: "failed" },
      )
      .eq("source_id", sourceId)
      .eq("status", "running")
      .throwOnError();
  }

  async findTitle(sourceId: string): Promise<string | null> {
    const { data } = await this.admin
      .from("summaries")
      .select("title")
      .eq("source_id", sourceId)
      .eq("status", "ready")
      .overrideTypes<{ title: string | null }[], { merge: false }>()
      .throwOnError();
    return data[0]?.title ?? null;
  }
}
