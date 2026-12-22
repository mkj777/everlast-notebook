import { Suspense, ViewTransition } from "react";
import { Mark } from "@/components/mark";
import { NotebooksSkeleton } from "@/components/skeleton";
import { listNotebooks } from "@/modules/notebooks/application/manage-notebooks";
import { SupabaseOwnNotebooks } from "@/modules/notebooks/infrastructure/supabase-notebooks";
import { Account } from "./account";
import { NotebookList } from "./notebooks/notebook-list";
import { getSessionClient, requireUser } from "./session";

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col p-2">
      <header className="flex min-h-[3.75rem] items-center justify-end gap-4 rounded-panel bg-surface p-2 pl-4">
        <ViewTransition name="mark" share="mark" default="none">
          <Mark landing className="mr-auto size-8" />
        </ViewTransition>
        <Suspense>
          <Account />
        </Suspense>
      </header>
      <main className="mx-auto flex w-full max-w-reading flex-1 flex-col px-2 py-10 tablet:px-4 tablet:py-16">
        <Suspense
          fallback={
            <>
              <h1 className="mb-8 text-display">Notebooks</h1>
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
  const own = new SupabaseOwnNotebooks(await getSessionClient());
  return <NotebookList notebooks={await listNotebooks(own)} />;
}
