"use client";

import type { ReactNode } from "react";
import { AnswerProblem, NoMatch, Question } from "@/components/chat";
import { Button } from "@/components/button";
import { EmptyState } from "@/components/empty-state";
import { FileIcon } from "@/components/file-icon";
import { Plus } from "@/components/icons";
import { Waiting } from "@/components/waiting";

/** Leer, lädt, Fehler und keine Treffer nebeneinander. */
export function States() {
  return (
    <section
      aria-label="Zustände"
      className="grid grid-cols-1 gap-2 px-2 tablet:grid-cols-2"
    >
      <State>
        <EmptyState
          icon={
            <>
              <FileIcon format="PDF" className="w-12" />
              <FileIcon format="DOCX" className="w-12" />
              <FileIcon format="MD" className="w-12" />
              <FileIcon format="TXT" className="w-12" />
            </>
          }
          title="Füge deine erste Datei hinzu"
          action={
            <Button variant="primary" icon={<Plus />}>
              Hinzufügen
            </Button>
          }
        >
          Danach kannst du Fragen dazu stellen.
        </EmptyState>
      </State>
      <State>
        <Question>Wie viele Stunden sind pro Woche erlaubt?</Question>
        <Waiting busy label="Sucht in 3 Dateien" />
      </State>
      <State>
        <Question>Gilt das auch für Azubis?</Question>
        <AnswerProblem onRetry={() => {}}>
          Das KI-Kontingent ist gerade aufgebraucht. Versuch es in einer Minute
          erneut.
        </AnswerProblem>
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
