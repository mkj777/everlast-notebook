import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { readId } from "@/app/api/responses";
import { getConversationDeps } from "@/app/conversation";
import { Profile } from "@/app/profile";
import { getSessionClient, requireUser } from "@/app/session";
import { SupabaseOwnNotebooks } from "@/modules/notebooks/infrastructure/supabase-notebooks";
import { listSources } from "@/modules/sources/application/list-sources";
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
  const {
    own: conversation,
    sources: own,
    summaries,
  } = await getConversationDeps();
  const [sources, exchanges] = await Promise.all([
    listSources(notebook.id, { own, summaries }),
    conversation.list(notebook.id),
  ]);
  return (
    <Workspace
      notebook={notebook}
      initialSources={sources}
      initialExchanges={exchanges}
      profile={<Profile />}
    />
  );
}
