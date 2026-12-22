import { Profile } from "@/app/profile";
import { ButtonLink } from "@/components/button";
import { EmptyState } from "@/components/empty-state";

/** Auch für fremde Notebooks. Dass es sie gibt, geht niemanden etwas an. */
export default function NotebookNotFound() {
  return (
    <main className="flex min-h-dvh">
      {/* Hier gibt es keine Seitenleiste, deshalb sitzt er wie auf der Startseite. */}
      <div className="absolute top-4 right-4">
        <Profile align="end" />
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
