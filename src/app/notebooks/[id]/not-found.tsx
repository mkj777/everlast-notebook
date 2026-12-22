import { Profile } from "@/app/profile";
import { ButtonLink } from "@/components/button";
import { EmptyState } from "@/components/empty-state";

/** Auch für fremde Notebooks. Dass es sie gibt, geht niemanden etwas an. */
export default function NotebookNotFound() {
  return (
    <main className="flex min-h-dvh flex-col p-safe">
      {/* Hier gibt es keine Seitenleiste, deshalb sitzt er wie auf der Startseite. */}
      <div className="relative">
        <div className="absolute top-2 right-2">
          <Profile align="end" />
        </div>
      </div>
      <EmptyState
        icon={null}
        title="Dieses Notebook gibt es nicht"
        action={<ButtonLink href="/">Alle Notebooks</ButtonLink>}
      >
        Vielleicht wurde es gelöscht, oder der Link ist unvollständig.
      </EmptyState>
    </main>
  );
}
