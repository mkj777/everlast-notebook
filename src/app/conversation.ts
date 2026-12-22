import { SupabaseNotebookStores } from "@/modules/retrieval/infrastructure/supabase-notebook-stores";
import { SupabaseOwnSources } from "@/modules/sources/infrastructure/supabase-sources";
import { SupabaseOwnSummaries } from "@/modules/sources/infrastructure/supabase-summaries";
import type { AnswerModel } from "@/modules/conversation/application/ports";
import { FakeAnswerModel } from "@/modules/conversation/infrastructure/fake-answer-model";
import { GeminiAnswerModel } from "@/modules/conversation/infrastructure/gemini-answer-model";
import {
  SupabaseOwnConversation,
  SupabaseQuestionRecords,
  type QuestionLimits,
} from "@/modules/conversation/infrastructure/supabase-conversation";
import { getSessionClient } from "./session";
import { getAdminClient } from "./sources";

/**
 * Google erlaubt weit mehr (ADR 002). Diese Grenzen schützen vor Missbrauch und vor hohen Kosten. Den
 * Testzugang teilen sich mehrere Personen, deshalb ist auch die Grenze pro Nutzer großzügig.
 */
const GEMINI_LIMITS: QuestionLimits = { perUser: 30, forEveryone: 100 };

let provider: { model: AnswerModel; limits: QuestionLimits } | undefined;

function getProvider() {
  // Derselbe Schalter wie für den Suchindex: Beides gibt es nur zusammen.
  return (provider ??=
    process.env.SEARCH_INDEX === "fake"
      ? {
          model: new FakeAnswerModel(),
          // Alle Tests im Browser fragen in derselben Minute.
          limits: { ...GEMINI_LIMITS, forEveryone: 10_000 },
        }
      : {
          model: new GeminiAnswerModel(process.env.GEMINI_API_KEY ?? ""),
          limits: GEMINI_LIMITS,
        });
}

/** Alles, was die Anwendungsfälle rund um Fragen und Antworten brauchen. */
export async function getConversationDeps() {
  const session = await getSessionClient();
  const admin = getAdminClient();
  const { model, limits } = getProvider();
  return {
    own: new SupabaseOwnConversation(session),
    sources: new SupabaseOwnSources(session),
    summaries: new SupabaseOwnSummaries(session),
    stores: new SupabaseNotebookStores(admin),
    records: new SupabaseQuestionRecords(admin, limits),
    model,
  };
}
