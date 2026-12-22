import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { readId } from "@/app/api/responses";
import { getSessionClient, requireUser } from "@/app/session";
import { getSourceDeps } from "@/app/sources";
import { SupabaseOwnNotebooks } from "@/modules/notebooks/infrastructure/supabase-notebooks";
import { listSources } from "@/modules/sources/application/list-sources";
import { Workspace } from "./workspace";

export const metadata: Metadata = { title: "Notebook" };

type Props = PageProps<"/notebooks/[id]">;

export default function NotebookPage(props: Props) {
  return (
    <Suspense>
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
  const sources = await listSources(notebook.id, await getSourceDeps());
  return <Workspace notebook={notebook} initialSources={sources} />;
}
