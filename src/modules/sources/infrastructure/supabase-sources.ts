import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  OwnSources,
  SourceFiles,
  SourceRecords,
  StoredSource,
  UploadRefusal,
} from "../application/ports";
import type { SourceError, SourceState } from "../domain/source";

const COLUMNS =
  "id, notebook_id, filename, storage_path, page_count, status, error_code, file_search_document, created_at, processing_started_at";

type Row = {
  id: string;
  notebook_id: string;
  filename: string;
  storage_path: string;
  page_count: number | null;
  status: SourceState["status"];
  error_code: SourceError | null;
  file_search_document: string | null;
  created_at: string;
  processing_started_at: string | null;
};

const toStoredSource = (row: Row): StoredSource => ({
  id: row.id,
  notebookId: row.notebook_id,
  filename: row.filename,
  pageCount: row.page_count,
  state:
    row.status === "failed"
      ? { status: "failed", error: row.error_code ?? "interrupted" }
      : { status: row.status },
  createdAt: new Date(row.created_at),
  processingStartedAt:
    row.processing_started_at === null
      ? null
      : new Date(row.processing_started_at),
  path: row.storage_path,
  document: row.file_search_document,
});

const FOREIGN_KEY_VIOLATION = "23503";
/** Fehler aus dem Trigger `sources_limit_uploads`. */
const LIMITS = new Set<string>([
  "too_many_uploads",
  "user_storage_full",
  "app_storage_full",
] satisfies UploadRefusal[]);

async function listSources(client: SupabaseClient, notebookId: string) {
  const { data } = await client
    .from("sources")
    .select(COLUMNS)
    .eq("notebook_id", notebookId)
    .order("created_at")
    .order("id")
    .overrideTypes<Row[], { merge: false }>()
    .throwOnError();
  return data.map(toStoredSource);
}

/** Mit der Session des Nutzers. Row Level Security entscheidet, was er sieht. */
export class SupabaseOwnSources implements OwnSources {
  constructor(private readonly session: SupabaseClient) {}

  async ownsNotebook(notebookId: string): Promise<boolean> {
    const { data } = await this.session
      .from("notebooks")
      .select("id")
      .eq("id", notebookId)
      .maybeSingle()
      .throwOnError();
    return data !== null;
  }

  list(notebookId: string): Promise<StoredSource[]> {
    return listSources(this.session, notebookId);
  }

  async find(sourceId: string): Promise<StoredSource | null> {
    const { data } = await this.session
      .from("sources")
      .select(COLUMNS)
      .eq("id", sourceId)
      .maybeSingle<Row>()
      .throwOnError();
    return data && toStoredSource(data);
  }

  async add(source: {
    notebookId: string;
    filename: string;
    sizeBytes: number;
  }): Promise<StoredSource | UploadRefusal> {
    const { data, error } = await this.session
      .from("sources")
      .insert({
        notebook_id: source.notebookId,
        filename: source.filename,
        size_bytes: source.sizeBytes,
      })
      .select(COLUMNS)
      .single<Row>();
    if (!error) return toStoredSource(data);
    // Ein fremdes und ein erfundenes Notebook ergeben denselben Fehler.
    if (error.code === FOREIGN_KEY_VIOLATION) return "notebook_not_found";
    if (LIMITS.has(error.message)) return error.message as UploadRefusal;
    throw error;
  }
}

/** Mit den Rechten des Servers. Wem die Quelle gehört, hat der Anwendungsfall vorher geprüft. */
export class SupabaseSourceRecords implements SourceRecords {
  constructor(private readonly admin: SupabaseClient) {}

  startProcessing(seen: StoredSource): Promise<boolean> {
    const update = this.admin
      .from("sources")
      .update({
        status: "processing",
        error_code: null,
        processing_started_at: new Date().toISOString(),
      })
      .eq("id", seen.id)
      .eq("status", seen.state.status);
    // Zwei Wiederholungen einer hängenden Quelle sehen denselben Status, aber nur eine dieselbe Zeit.
    return changed(
      (seen.processingStartedAt
        ? update.eq(
            "processing_started_at",
            seen.processingStartedAt.toISOString(),
          )
        : update.is("processing_started_at", null)
      )
        .select("id")
        .throwOnError(),
    );
  }

  markReady(
    sourceId: string,
    result: { pageCount: number; document: string },
  ): Promise<boolean> {
    return changed(
      this.admin
        .from("sources")
        .update({
          status: "ready",
          page_count: result.pageCount,
          file_search_document: result.document,
        })
        .eq("id", sourceId)
        .eq("status", "processing")
        .select("id")
        .throwOnError(),
    );
  }

  markFailed(
    sourceId: string,
    from: "uploading" | "processing",
    error: SourceError,
  ): Promise<boolean> {
    return changed(
      this.admin
        .from("sources")
        .update({ status: "failed", error_code: error })
        .eq("id", sourceId)
        .eq("status", from)
        .select("id")
        .throwOnError(),
    );
  }

  async remove(sourceId: string): Promise<void> {
    await this.admin.from("sources").delete().eq("id", sourceId).throwOnError();
  }

  list(notebookId: string): Promise<StoredSource[]> {
    return listSources(this.admin, notebookId);
  }
}

async function changed(update: PromiseLike<{ data: unknown[] }>) {
  return (await update).data.length > 0;
}

/** Der Browser lädt sofort. Geprüft wird die Zeit nur am Anfang, ein langsamer Download läuft zu Ende. */
const DOWNLOAD_URL_SECONDS = 120;

/** Der Bucket `sources`. Nur der Server stellt Upload-URLs aus und löscht. */
export class SupabaseSourceFiles implements SourceFiles {
  private readonly bucket;

  constructor(admin: SupabaseClient) {
    this.bucket = admin.storage.from("sources");
  }

  async createUploadUrl(path: string): Promise<string> {
    const { data, error } = await this.bucket.createSignedUploadUrl(path);
    if (error) throw error;
    return data.signedUrl;
  }

  async createDownloadUrl(path: string): Promise<string> {
    const { data, error } = await this.bucket.createSignedUrl(
      path,
      DOWNLOAD_URL_SECONDS,
    );
    if (error) throw error;
    return data.signedUrl;
  }

  async read(path: string): Promise<Blob | null> {
    if (!(await this.bucket.exists(path)).data) return null;
    const { data, error } = await this.bucket.download(path);
    if (error) throw error;
    return data;
  }

  async remove(paths: string[]): Promise<void> {
    if (paths.length === 0) return;
    const { error } = await this.bucket.remove(paths);
    if (error) throw error;
  }
}
