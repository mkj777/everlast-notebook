import { Suspense, ViewTransition } from "react";
import { Mark } from "@/components/mark";
import { NotebooksSkeleton } from "@/components/skeleton";
import { listNotebooks } from "@/modules/notebooks/application/manage-notebooks";
import { SupabaseOwnNotebooks } from "@/modules/notebooks/infrastructure/supabase-notebooks";
import { SupabaseOwnCovers } from "@/modules/sources/infrastructure/supabase-covers";
import { NotebookList } from "./notebooks/notebook-list";
import { Profile } from "./profile";
import { getSessionClient, requireUser } from "./session";

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col p-safe">
      <header className="flex min-h-[3.75rem] items-center justify-between rounded-panel bg-surface p-2 pl-4">
        <ViewTransition name="mark" share="mark" default="none">
          <Mark landing className="size-8" />
        </ViewTransition>
        <Profile align="end" />
      </header>
      <main className="flex flex-1 flex-col pt-6">
        <Suspense
          fallback={
            <>
              <div className="mb-6 flex min-h-target items-center">
                <h1 className="text-display">Notebooks</h1>
              </div>
              <NotebooksSkeleton />
            </>
          }
        >
          <Notebooks />
        </Suspense>
      </main>
    </div>
  );
}

async function Notebooks() {
  await requireUser();
  const session = await getSessionClient();
  const notebooks = await listNotebooks({
    own: new SupabaseOwnNotebooks(session),
    covers: new SupabaseOwnCovers(session),
  });
  return <NotebookList notebooks={notebooks} now={new Date()} />;
}
