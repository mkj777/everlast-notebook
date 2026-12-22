import { createClient } from "@supabase/supabase-js";
import { SupabaseNotebookNames } from "@/modules/notebooks/infrastructure/supabase-notebook-names";
import { NotebookIndex } from "@/modules/retrieval/application/notebook-index";
import type { SearchIndex } from "@/modules/retrieval/application/search-index";
import { FakeSearchIndex } from "@/modules/retrieval/infrastructure/fake-search-index";
import { GeminiSearchIndex } from "@/modules/retrieval/infrastructure/gemini-search-index";
import { SupabaseNotebookStores } from "@/modules/retrieval/infrastructure/supabase-notebook-stores";
import type { SummaryModel } from "@/modules/sources/application/ports";
import { FakeSummaryModel } from "@/modules/sources/infrastructure/fake-summary-model";
import { GeminiSummaryModel } from "@/modules/sources/infrastructure/gemini-summary-model";
import {
  SupabaseOwnSources,
  SupabaseSourceFiles,
  SupabaseSourceRecords,
} from "@/modules/sources/infrastructure/supabase-sources";
import {
  SupabaseOwnSummaries,
  SupabaseSummaryRecords,
} from "@/modules/sources/infrastructure/supabase-summaries";
import { WorkerPdfReader } from "@/modules/sources/infrastructure/worker-pdf-reader";
import { getSessionClient } from "./session";

let provider: { index: SearchIndex; summaryModel: SummaryModel } | undefined;

function getProvider() {
  const apiKey = process.env.GEMINI_API_KEY ?? "";
  // Die Tests im Browser laufen ohne Schlüssel (playwright.config.ts).
  return (provider ??=
    process.env.SEARCH_INDEX === "fake"
      ? { index: new FakeSearchIndex(), summaryModel: new FakeSummaryModel() }
      : {
          index: new GeminiSearchIndex(apiKey),
          summaryModel: new GeminiSummaryModel(apiKey),
        });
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
  const session = await getSessionClient();
  const { index, summaryModel } = getProvider();
  return {
    own: new SupabaseOwnSources(session),
    summaries: new SupabaseOwnSummaries(session),
    records: new SupabaseSourceRecords(admin),
    files: new SupabaseSourceFiles(admin),
    reader: new WorkerPdfReader(),
    index: new NotebookIndex(index, new SupabaseNotebookStores(admin)),
    summaryRecords: new SupabaseSummaryRecords(admin),
    summaryModel,
    names: new SupabaseNotebookNames(admin),
  };
}
