import { SupabaseNotebookStores } from "@/modules/retrieval/infrastructure/supabase-notebook-stores";
import { SupabaseOwnSources } from "@/modules/sources/infrastructure/supabase-sources";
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
 * Google erlaubt 15 Anfragen pro Minute für die ganze App (ADR 002). Der Rest ist Reserve für den zweiten
 * Versuch, wenn das Modell überlastet ist.
 */
const GEMINI_LIMITS: QuestionLimits = { perUser: 5, forEveryone: 12 };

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
    stores: new SupabaseNotebookStores(admin),
    records: new SupabaseQuestionRecords(admin, limits),
    model,
  };
}
