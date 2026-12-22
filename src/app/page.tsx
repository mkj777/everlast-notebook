import { Suspense, ViewTransition } from "react";
import { Mark } from "@/components/mark";
import { NotebooksSkeleton } from "@/components/skeleton";
import { listNotebooks } from "@/modules/notebooks/application/manage-notebooks";
import { SupabaseOwnNotebooks } from "@/modules/notebooks/infrastructure/supabase-notebooks";
import { NotebookList } from "./notebooks/notebook-list";
import { Profile } from "./profile";
import { getSessionClient, requireUser } from "./session";

export default function HomePage() {
  return (
    <div className="flex h-dvh flex-col p-2">
      <header className="flex min-h-[3.75rem] shrink-0 items-center rounded-panel bg-surface p-2 pr-16 pl-4">
        <ViewTransition name="mark" share="mark" default="none">
          <Mark landing className="size-8" />
        </ViewTransition>
        <Profile />
      </header>
      {/* Nur die Liste scrollt. Mit einem Scrollbalken am Fenster spränge der Profil-Button. */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <main className="mx-auto flex min-h-full w-full max-w-reading flex-col px-2 py-10 tablet:px-4 tablet:py-16">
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
    </div>
  );
}

async function Notebooks() {
  await requireUser();
  const own = new SupabaseOwnNotebooks(await getSessionClient());
  return <NotebookList notebooks={await listNotebooks(own)} />;
}
