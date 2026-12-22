import { AppHeader } from "@/components/app-header";
import {
  ChatSkeleton,
  FilesSkeleton,
  TitleSkeleton,
} from "@/components/skeleton";

/**
 * Das Notebook, solange es lädt. Auf dem Handy steht noch nicht fest, welcher Tab offen ist. Dort bleiben
 * Leiste und Bereich leer. Das Profil ist noch ein Umriss: Der Button würde gleich ersetzt, und ein schon
 * geöffnetes Popover ginge dabei zu.
 */
export function WorkspaceSkeleton() {
  return (
    <div className="flex h-dvh flex-col p-safe">
      <AppHeader
        actions={
          <div
            aria-hidden
            className="size-target rounded-control bg-surface-raised"
          />
        }
      >
        <TitleSkeleton />
      </AppHeader>
      <main className="flex min-h-0 flex-1 flex-col gap-2">
        <div className="h-[3.25rem] shrink-0 rounded-panel bg-surface tablet:hidden" />
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 tablet:grid-cols-2 desktop:grid-cols-[var(--container-rail)_minmax(0,1fr)]">
          <div className="max-tablet:hidden">
            <FilesSkeleton count={2} />
          </div>
          <div className="overflow-hidden rounded-panel bg-surface tablet:px-8 tablet:pt-10">
            <div className="max-tablet:hidden">
              <ChatSkeleton />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
