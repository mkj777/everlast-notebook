import { Close, Plus } from "./icons";
import { Busy } from "./busy";

type Format = "PDF" | "DOCX" | "MD" | "TXT";

type SourceFile = {
  name: string;
  format: Format;
  state?: "busy" | "failed";
  /** Ein Zitat im Chat stammt aus dieser Datei. */
  cited?: boolean;
};

export const FILES: SourceFile[] = [
  { name: "Arbeitszeitgesetz", format: "PDF", cited: true },
  { name: "Regeln im Team", format: "MD", cited: true },
  { name: "Tarifvertrag 2026", format: "DOCX" },
  { name: "Gleitzeit", format: "TXT", state: "busy" },
  { name: "Aushang", format: "PDF", state: "failed" },
];

/** Die Ablage: Jede Datei steckt als Blatt hinter der Vorderkante ihres Fachs. */
export function Files({
  className,
  open,
  onOpen,
}: {
  className: string;
  open: string;
  onOpen: (name: string) => void;
}) {
  return (
    <section
      aria-label="Dateien"
      className={`min-h-0 flex-col gap-8 pt-4 text-ink-muted ${className}`}
    >
      <div className="flex items-center justify-between pr-3 pl-6 text-label">
        <h1 className="text-ink">Arbeitszeit</h1>
        <button
          type="button"
          aria-label="Dateien hinzufügen"
          className="grid size-target place-items-center transition-colors hover:text-ink"
        >
          <Plus />
        </button>
      </div>
      <ul className="grid min-h-0 grid-cols-[repeat(auto-fill,minmax(8.25rem,1fr))] gap-y-6 overflow-x-clip overflow-y-auto mx-3 pb-8 text-caption">
        {FILES.map((file) => (
          <Slot
            key={file.name}
            file={file}
            open={file.name === open}
            onOpen={() => onOpen(file.name)}
          />
        ))}
      </ul>
    </section>
  );
}

function Slot({
  file: { name, format, state, cited },
  open,
  onOpen,
}: {
  file: SourceFile;
  open: boolean;
  onOpen: () => void;
}) {
  const content = (
    <>
      <span className="block h-24 overflow-hidden px-3">
        <Sheet format={format} state={state} cited={cited} />
      </span>
      {/* Die Vorderkante. Hinter der letzten Datei läuft sie leer weiter. */}
      <span className="relative flex flex-1 flex-col bg-surface-raised px-3 py-3 group-last:after:absolute group-last:after:inset-y-0 group-last:after:left-full group-last:after:w-dvw group-last:after:bg-surface-raised">
        {state === "busy" && (
          <span className="absolute inset-x-0 top-0">
            <Busy label="Wird verarbeitet" />
          </span>
        )}
        <span className="wrap-anywhere hyphens-auto">{name}</span>
        {state === "failed" && (
          <span className="text-danger">Kein lesbarer Text</span>
        )}
        <span className="sr-only">
          {" "}
          {format}
          {cited && ", im Chat zitiert"}
        </span>
      </span>
    </>
  );

  return (
    <li className="group relative grid">
      {state ? (
        <div className="flex flex-col">{content}</div>
      ) : (
        <button
          type="button"
          aria-current={open}
          onClick={onOpen}
          // Der Fokusrahmen liegt als ::after über der Vorderkante, sonst verdeckt sie ihn.
          className="group/file relative flex flex-col text-left transition-colors outline-none focus-visible:after:absolute focus-visible:after:inset-0 focus-visible:after:border-2 focus-visible:after:border-focus hover:text-ink aria-[current=true]:text-ink forced-colors:aria-[current=true]:underline"
        >
          {content}
        </button>
      )}
      {state === "failed" && (
        <button
          type="button"
          aria-label={`${name} entfernen`}
          className="absolute top-2 right-3 grid size-target place-items-center text-paper-ink -outline-offset-2 outline-paper-ink"
        >
          <Close />
        </button>
      )}
    </li>
  );
}

/** Je weiter ein Blatt aus dem Fach ragt, desto näher ist es dem Gespräch. */
function Sheet({ format, state, cited }: Omit<SourceFile, "name">) {
  const position =
    state === "busy"
      ? "translate-y-12"
      : "translate-y-3 group-hover/file:translate-y-1 group-aria-[current=true]/file:translate-y-0 group-aria-[current=true]/file:bg-paper";

  return (
    <span
      aria-hidden
      className={`relative block h-full border border-transparent bg-paper-shade p-3 text-paper-ink transition-[translate,background-color] duration-move ${position}`}
    >
      {cited && (
        <span className="absolute top-8 -left-1 h-4 w-3 rounded-edge border border-transparent bg-citation" />
      )}
      <span
        className="block font-medium"
        // Schmal gestellt, damit auch DOCX neben das Kreuz passt.
        style={{ fontStretch: "75%" }}
      >
        {format}
      </span>
      {state !== "failed" && <Lines format={format} />}
    </span>
  );
}

/** Schriftbild des Formats: gesetzte Seite, Fließtext, Gliederung, reine Zeilen. */
const LINES: Record<Format, string> = {
  PDF: "M20 3h32M0 13h72M0 20h72M0 27h72M0 34h72M0 41h72",
  DOCX: "M0 3h40M0 13h72M0 20h66M0 27h70M0 34h30",
  MD: "M3 0v10M8 0v10M0 3h11M0 7h11M18 5h34M4 20h3M12 20h52M4 28h3M12 28h40M4 36h3M12 36h46",
  TXT: "M0 3h58M0 10h72M0 17h44M0 24h66M0 31h52",
};

function Lines({ format }: { format: Format }) {
  return (
    <svg
      viewBox="0 0 72 44"
      fill="none"
      stroke="currentColor"
      className="mt-3 w-full"
    >
      <path d={LINES[format]} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
