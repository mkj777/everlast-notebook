"use client";

import type { ReactNode } from "react";
import { NoMatch, Question, Searching } from "./chat";
import { FileIcon, Plus } from "./icons";

/** Leer, lädt, Fehler und keine Treffer nebeneinander. */
export function States() {
  return (
    <section
      aria-label="Zustände"
      className="grid grid-cols-1 gap-2 px-2 tablet:grid-cols-2"
    >
      <State>
        <div className="grid justify-items-center gap-2 text-center">
          <div className="mb-2 flex gap-2">
            <FileIcon format="PDF" className="w-12" />
            <FileIcon format="DOCX" className="w-12" />
            <FileIcon format="MD" className="w-12" />
            <FileIcon format="TXT" className="w-12" />
          </div>
          <h2 className="text-title">Füge deine erste Datei hinzu</h2>
          <p className="text-label text-ink-muted">
            Danach kannst du Fragen dazu stellen.
          </p>
          <button
            type="button"
            className="mt-4 flex min-h-target items-center gap-2 rounded-control border border-transparent bg-accent pr-4 pl-3 text-label font-medium text-on-fill transition-colors hover:bg-accent-hover"
          >
            <Plus />
            Hinzufügen
          </button>
        </div>
      </State>
      <State>
        <Question>Wie viele Stunden sind pro Woche erlaubt?</Question>
        <Searching files={3} />
      </State>
      <State>
        <Question>Gilt das auch für Azubis?</Question>
        <div role="alert" className="grid justify-items-start gap-4">
          <p className="text-pretty text-danger">
            Das KI-Kontingent ist gerade aufgebraucht. Versuch es in einer
            Minute erneut.
          </p>
          <button
            type="button"
            className="min-h-target rounded-control border border-line-strong px-4 text-label font-medium transition-colors hover:bg-surface-raised"
          >
            Erneut versuchen
          </button>
        </div>
      </State>
      <State>
        <Question>Wie hoch ist der Mindestlohn?</Question>
        <NoMatch />
      </State>
    </section>
  );
}

function State({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-[20rem] grid-cols-1 content-center gap-4 rounded-panel bg-surface px-4 py-8 tablet:p-8">
      {children}
    </div>
  );
}
