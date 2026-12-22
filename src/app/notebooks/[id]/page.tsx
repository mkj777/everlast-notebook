import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { Suspense } from "react";
import { readId } from "@/app/api/responses";
import { getConversationDeps } from "@/app/conversation";
import { Profile } from "@/app/profile";
import { getSessionClient, requireUser } from "@/app/session";
import { SupabaseOwnNotebooks } from "@/modules/notebooks/infrastructure/supabase-notebooks";
import { indexMissing } from "@/modules/retrieval/application/find-passages";
import { listSources } from "@/modules/sources/application/list-sources";
import { readOwnPages } from "@/modules/sources/application/read-pages";
import { Workspace } from "./workspace";
import { WorkspaceSkeleton } from "./workspace-skeleton";

export const metadata: Metadata = { title: "Notebook" };

type Props = PageProps<"/notebooks/[id]">;

export default function NotebookPage(props: Props) {
  return (
    <Suspense fallback={<WorkspaceSkeleton profile={<Profile />} />}>
      <Notebook {...props} />
    </Suspense>
  );
}

async function Notebook(props: Props) {
  await requireUser();
  const id = await readId(props);
  const notebook =
    id && (await new SupabaseOwnNotebooks(await getSessionClient()).find(id));
  if (!notebook) notFound();
  const deps = await getConversationDeps();
  const [sources, exchanges] = await Promise.all([
    listSources(notebook.id, { own: deps.sources, summaries: deps.summaries }),
    deps.own.list(notebook.id),
  ]);
  // Dateien von vor der eigenen Suche werden durchsuchbar, bevor jemand fragt. Sonst wartet die erste Frage.
  after(() =>
    indexMissing(
      sources.filter(({ state }) => state.status === "ready"),
      { ...deps, readPages: (id) => readOwnPages(id, deps.sources, deps) },
    ),
  );
  return (
    <Workspace
      notebook={notebook}
      initialSources={sources}
      initialExchanges={exchanges}
      profile={<Profile />}
    />
  );
}
