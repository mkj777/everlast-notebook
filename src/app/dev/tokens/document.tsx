import { useEffect, useRef, type ReactNode } from "react";
import { Button, IconButton } from "@/components/button";
import { EmptyState } from "@/components/empty-state";
import { FileIcon } from "@/components/file-icon";
import { ChevronDown, ChevronUp, Close } from "@/components/icons";
import { DocumentSkeleton } from "@/components/skeleton";
import { CITATIONS, type SourceFile, type Workspace } from "./workspace";

export function Document({
  file,
  workspace,
  loading,
  onClose,
  onRemove,
}: {
  file: SourceFile;
  workspace: Workspace;
  loading: boolean;
  onRemove: () => void;
  onClose: () => void;
}) {
  return (
    <>
      <div className="flex items-center gap-2 py-2 pr-2 pl-4 tablet:pl-6">
        <FileIcon format={file.format} className="w-6" />
        <h2 className="mr-auto truncate text-label font-medium">{file.name}</h2>
        <Steps file={file} workspace={workspace} />
        <IconButton label="Dokument schließen" onClick={onClose}>
          <Close />
        </IconButton>
      </div>
      {loading ? (
        <div className="flex-1 overflow-hidden px-4 pb-4 tablet:px-6 tablet:pb-6">
          <DocumentSkeleton />
        </div>
      ) : file.state ? (
        <Unreadable file={file} onRemove={onRemove} />
      ) : (
        <Page file={file} citation={workspace.citation} />
      )}
    </>
  );
}

/** Zur vorigen und nächsten zitierten Stelle dieser Datei. */
function Steps({
  file,
  workspace: { citation, openCitation },
}: {
  file: SourceFile;
  workspace: Workspace;
}) {
  const numbers = Object.keys(CITATIONS)
    .map(Number)
    .filter((number) => CITATIONS[number]?.file === file.id);
  if (numbers.length === 0) return null;

  const index = numbers.indexOf(citation);
  const go = (next: number) =>
    openCitation(numbers.at(next % numbers.length) ?? 0);
  return (
    <div className="flex items-center">
      <span className="mr-1 text-caption whitespace-nowrap text-ink-muted tabular-nums">
        {index < 0 ? (
          `${numbers.length} ${numbers.length === 1 ? "Stelle" : "Stellen"}`
        ) : (
          <>
            <span className="sr-only tablet:not-sr-only">Stelle </span>
            {index + 1} von {numbers.length}
          </>
        )}
      </span>
      <IconButton
        label="Vorige Stelle"
        onClick={() => go(index < 0 ? -1 : index - 1)}
      >
        <ChevronUp />
      </IconButton>
      <IconButton label="Nächste Stelle" onClick={() => go(index + 1)}>
        <ChevronDown />
      </IconButton>
    </div>
  );
}

function Unreadable({
  file,
  onRemove,
}: {
  file: SourceFile;
  onRemove: () => void;
}) {
  const failed = file.state === "failed";
  return (
    <EmptyState
      heading="h3"
      icon={
        <FileIcon
          format={file.format}
          className={`w-16 ${failed ? "" : "animate-busy"}`}
        />
      }
      title={failed ? "In dieser Datei ist kein lesbarer Text" : file.info}
      action={
        failed && (
          <Button variant="outline" onClick={onRemove}>
            Datei entfernen
          </Button>
        )
      }
    >
      {failed
        ? "Wahrscheinlich ist es ein Scan. Lade eine Fassung mit Text hoch."
        : "Gleich kannst du dazu Fragen stellen."}
    </EmptyState>
  );
}

function Page({ file, citation }: { file: SourceFile; citation: number }) {
  const scroller = useRef<HTMLDivElement>(null);

  // Holt die Stelle ins obere Drittel, wenn sie nicht zu sehen ist. Scrollt nur diesen
  // Bereich, nie die ganze Seite.
  useEffect(() => {
    const view = scroller.current;
    if (!view) return;

    const passage = view.querySelector("[data-open]")?.getBoundingClientRect();
    if (!passage) {
      view.scrollTop = 0;
      return;
    }
    const frame = view.getBoundingClientRect();
    if (passage.top < frame.top || passage.bottom > frame.bottom)
      view.scrollTop += passage.top - frame.top - frame.height / 3;
  }, [file.id, citation]);

  const passage = (number: number) => (
    <mark
      // Neuer Schlüssel startet die Animation neu, sobald die Stelle offen ist.
      key={`${number}-${number === citation}`}
      data-open={number === citation || undefined}
      className={`box-decoration-clone bg-citation-paper bg-no-repeat py-mark ${number === citation ? "animate-mark bg-marker" : ""}`}
    >
      {number === citation && (
        <span
          aria-hidden
          className="absolute -left-3 min-w-6 rounded-mark border border-transparent bg-citation px-1 py-1 text-center font-sans text-caption font-medium text-on-fill tabular-nums"
        >
          {number}
        </span>
      )}
      {CITATIONS[number]?.text}
    </mark>
  );

  return (
    <div
      ref={scroller}
      role="region"
      aria-label={file.name}
      tabIndex={0}
      className="flex-1 overflow-y-auto px-4 pb-4 -outline-offset-2 tablet:px-6 tablet:pb-6"
    >
      <article
        className="relative mx-auto grid max-w-reading gap-4 rounded-paper bg-paper px-6 py-8 text-paper-ink tablet:p-12"
        // PDF und Word bringen ihre eigene Schrift mit.
        style={
          file.format === "PDF" || file.format === "DOCX"
            ? { fontFamily: "'Times New Roman', serif" }
            : undefined
        }
      >
        <Content id={file.id} passage={passage} />
      </article>
    </div>
  );
}

function Content({
  id,
  passage,
}: {
  id: string;
  passage: (number: number) => ReactNode;
}) {
  if (id === "law")
    return (
      <>
        <Section title="§ 3 Arbeitszeit der Arbeitnehmer">
          Die werktägliche Arbeitszeit der Arbeitnehmer darf acht Stunden nicht
          überschreiten. Sie kann auf bis zu zehn Stunden nur verlängert werden,
          wenn innerhalb von sechs Kalendermonaten oder innerhalb von 24 Wochen
          im Durchschnitt acht Stunden werktäglich nicht überschritten werden.
        </Section>
        <Section title="§ 4 Ruhepausen">
          Die Arbeit ist durch im voraus feststehende {passage(1)} und{" "}
          {passage(3)} insgesamt zu unterbrechen. Die Ruhepausen nach Satz 1
          können {passage(2)} Länger als sechs Stunden hintereinander dürfen
          Arbeitnehmer nicht ohne Ruhepause beschäftigt werden.
        </Section>
        <Section title="§ 5 Ruhezeit">
          (1) Die Arbeitnehmer müssen nach Beendigung der täglichen Arbeitszeit
          eine ununterbrochene Ruhezeit von mindestens elf Stunden haben.
        </Section>
        <Section title="§ 6 Nacht- und Schichtarbeit">
          (1) Die Arbeitszeit der Nacht- und Schichtarbeitnehmer ist nach den
          gesicherten arbeitswissenschaftlichen Erkenntnissen über die
          menschengerechte Gestaltung der Arbeit festzulegen.
        </Section>
      </>
    );
  if (id === "team")
    return (
      <>
        <h3 className="text-title">Regeln im Team</h3>
        <ul className="grid list-disc gap-2 pl-4">
          <li>Kernzeit ist von 10 bis 15 Uhr.</li>
          <li>{passage(4)}</li>
          <li>Wer später kommt, sagt am Vortag Bescheid.</li>
        </ul>
      </>
    );
  if (id === "contract")
    return (
      <>
        <h3 className="text-title">Tarifvertrag 2026</h3>
        <p>
          Die regelmäßige wöchentliche Arbeitszeit beträgt 38 Stunden. Sie
          verteilt sich auf fünf Tage.
        </p>
        <p>Der Urlaub beträgt 30 Arbeitstage im Kalenderjahr.</p>
      </>
    );
  return <p>Am Freitag endet die Arbeit um 14 Uhr.</p>;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-2 pb-3">
      <h3 className="text-center font-medium">{title}</h3>
      <p>{children}</p>
    </section>
  );
}
