import type { ReactNode } from "react";
import { AppHeader } from "@/components/app-header";
import { EmptyState } from "@/components/empty-state";
import { Mark } from "@/components/mark";

/** Eine Seite, die nur sagt, was los ist und wie es weitergeht: nicht gefunden oder ein Fehler. */
export function MessagePage({
  home = false,
  profile,
  title,
  action,
  children,
}: {
  /** Steht anstelle der Übersicht. Dann führt nichts dorthin zurück. */
  home?: boolean;
  profile?: ReactNode;
  title: string;
  action: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col p-safe">
      <AppHeader home={home} actions={profile}>
        {home && <p className="truncate text-title">Notebooks</p>}
      </AppHeader>
      <main className="flex flex-1">
        <EmptyState
          heading="h1"
          icon={<Mark state="apart" tone="quiet" className="size-16" />}
          title={title}
          action={action}
        >
          {children}
        </EmptyState>
      </main>
    </div>
  );
}
