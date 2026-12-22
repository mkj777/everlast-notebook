import { createClient } from "@supabase/supabase-js";
import { NotebookIndex } from "@/modules/retrieval/application/notebook-index";
import type { SearchIndex } from "@/modules/retrieval/application/search-index";
import { FakeSearchIndex } from "@/modules/retrieval/infrastructure/fake-search-index";
import { GeminiSearchIndex } from "@/modules/retrieval/infrastructure/gemini-search-index";
import { SupabaseNotebookStores } from "@/modules/retrieval/infrastructure/supabase-notebook-stores";
import {
  SupabaseOwnSources,
  SupabaseSourceFiles,
  SupabaseSourceRecords,
} from "@/modules/sources/infrastructure/supabase-sources";
import { WorkerPdfReader } from "@/modules/sources/infrastructure/worker-pdf-reader";
import { getSessionClient } from "./session";

let searchIndex: SearchIndex | undefined;

function getSearchIndex(): SearchIndex {
  // Die Tests im Browser laufen ohne Schlüssel (playwright.config.ts).
  return (searchIndex ??=
    process.env.SEARCH_INDEX === "fake"
      ? new FakeSearchIndex()
      : new GeminiSearchIndex(process.env.GEMINI_API_KEY ?? ""));
}

/** Datenbank und Storage mit den Rechten des Servers, an Row Level Security vorbei. */
export const getAdminClient = () =>
  createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.SUPABASE_SECRET_KEY ?? "",
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

/** Alles, was die Anwendungsfälle rund um Quellen brauchen. */
export async function getSourceDeps() {
  const admin = getAdminClient();
  return {
    own: new SupabaseOwnSources(await getSessionClient()),
    records: new SupabaseSourceRecords(admin),
    files: new SupabaseSourceFiles(admin),
    reader: new WorkerPdfReader(),
    index: new NotebookIndex(
      getSearchIndex(),
      new SupabaseNotebookStores(admin),
    ),
  };
}
