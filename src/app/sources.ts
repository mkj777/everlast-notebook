import { createClient } from "@supabase/supabase-js";
import { SupabaseNotebookNames } from "@/modules/notebooks/infrastructure/supabase-notebook-names";
import type { Embedder } from "@/modules/retrieval/application/ports";
import { FakeEmbedder } from "@/modules/retrieval/infrastructure/fake-embedder";
import { FileSearchStores } from "@/modules/retrieval/infrastructure/file-search-stores";
import { GeminiEmbedder } from "@/modules/retrieval/infrastructure/gemini-embedder";
import {
  SupabaseOwnPassages,
  SupabasePassageRecords,
} from "@/modules/retrieval/infrastructure/supabase-passages";
import type { SummaryModel } from "@/modules/sources/application/ports";
import { FakeSummaryModel } from "@/modules/sources/infrastructure/fake-summary-model";
import { GeminiSummaryModel } from "@/modules/sources/infrastructure/gemini-summary-model";
import {
  SupabaseCoverRecords,
  SupabaseOwnCovers,
} from "@/modules/sources/infrastructure/supabase-covers";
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

let provider: { embedder: Embedder; summaryModel: SummaryModel } | undefined;

function getProvider() {
  const apiKey = process.env.GEMINI_API_KEY ?? "";
  // Die Tests im Browser laufen ohne Schlüssel (playwright.config.ts).
  return (provider ??=
    process.env.SEARCH_INDEX === "fake"
      ? { embedder: new FakeEmbedder(), summaryModel: new FakeSummaryModel() }
      : {
          embedder: new GeminiEmbedder(apiKey),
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
  const { embedder, summaryModel } = getProvider();
  return {
    own: new SupabaseOwnSources(session),
    summaries: new SupabaseOwnSummaries(session),
    covers: new SupabaseOwnCovers(session),
    records: new SupabaseSourceRecords(admin),
    files: new SupabaseSourceFiles(admin),
    reader: new WorkerPdfReader(),
    embedder,
    passages: new SupabaseOwnPassages(session),
    passageRecords: new SupabasePassageRecords(admin),
    oldStores: new FileSearchStores(admin, process.env.GEMINI_API_KEY ?? ""),
    summaryRecords: new SupabaseSummaryRecords(admin),
    summaryModel,
    coverRecords: new SupabaseCoverRecords(admin),
    names: new SupabaseNotebookNames(admin),
  };
}
