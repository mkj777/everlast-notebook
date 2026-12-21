"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { ArrowUp, Close, Plus } from "./icons";

type Area = "sources" | "chat" | "document";

const AREAS: [Area, string][] = [
  ["sources", "Quellen"],
  ["chat", "Chat"],
  ["document", "PDF"],
];

/**
 * Die App-Ansicht, nur aus Tokens. Ein Muster und keine Komponente: Die Bausteine der App
 * entstehen auf Base UI unter src/components.
 */
export function Scene() {
  const [area, setArea] = useState<Area>("chat");
  // 0: Das PDF ist zu. Dann ist auch kein Zitat offen.
  const [citation, setCitation] = useState(1);
  const open = citation > 0;

  const visible = (name: Area) => {
    if (name === area) return "flex";
    // Tablet: Chat bleibt stehen, Quellen und PDF teilen sich den Platz daneben.
    if (name === "chat") return "hidden tablet:flex";
    if (name === "sources" && area === "chat") return "hidden tablet:flex";
    return name === "document" && !open ? "hidden" : "hidden desktop:flex";
  };

  const show = (number: number) => {
    setCitation(number);
    setArea("document");
  };

  return (
    <div
      className="flex h-dvh max-h-[60rem] min-h-[40rem] flex-col"
      // Erste Quelle, erste Frage und Papierkante beginnen auf dieser Höhe:
      // Rand oben, eine Zeile Bedienung, Abstand.
      style={
        {
          "--content-top":
            "calc(var(--spacing-4) + var(--spacing-target) + var(--spacing-8))",
        } as CSSProperties
      }
    >
      <nav
        aria-label="Bereiche"
        className="grid grid-cols-3 px-6 tablet:hidden"
      >
        {AREAS.map(([name, label]) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === area}
            onClick={() =>
              name === "document" ? show(citation || 1) : setArea(name)
            }
            className="min-h-target border-b-2 border-transparent py-4 text-label text-ink-muted transition-colors hover:text-ink aria-pressed:border-ink aria-pressed:text-ink"
          >
            {label}
          </button>
        ))}
      </nav>

      <div
        className={`grid min-h-0 flex-1 grid-cols-1 tablet:grid-cols-2 ${open ? "desktop:grid-cols-[var(--container-rail)_minmax(0,1fr)_minmax(0,1fr)]" : "desktop:grid-cols-[var(--container-rail)_minmax(0,1fr)]"}`}
      >
        <Sources
          className={visible("sources")}
          open={open}
          onOpen={() => show(citation || 1)}
        />
        <Chat className={visible("chat")} active={citation} onCite={show} />
        <Document
          className={visible("document")}
          active={citation}
          onClose={() => {
            setCitation(0);
            setArea("chat");
          }}
        />
      </div>
    </div>
  );
}

function Sources({
  className,
  open,
  onOpen,
}: {
  className: string;
  open: boolean;
  onOpen: () => void;
}) {
  const row =
    "min-h-target w-full rounded-edge px-3 text-left transition-colors hover:text-ink aria-[current=true]:bg-surface-hover aria-[current=true]:text-ink forced-colors:aria-[current=true]:underline";

  return (
    <section
      aria-label="Quellen"
      className={`flex-col gap-8 px-3 pt-4 pb-8 text-label text-ink-muted tablet:px-4 ${className}`}
    >
      <h1 className="flex min-h-target items-center px-3 text-ink">
        Arbeitszeit
      </h1>
      <ul className="grid gap-1">
        <li>
          <button
            type="button"
            aria-current={open}
            onClick={onOpen}
            className={row}
          >
            Arbeitszeitgesetz
          </button>
        </li>
        <li>
          <button type="button" onClick={onOpen} className={row}>
            Tarifvertrag 2026
          </button>
        </li>
        <li className="grid gap-2 px-3 py-3">
          Gleitzeit
          <Busy label="Wird verarbeitet" />
        </li>
        <li className="flex min-h-target items-center pl-3">
          <span className="grid flex-1 gap-1">
            Aushang
            <span className="text-caption text-danger">
              Scan ohne lesbaren Text
            </span>
          </span>
          <button
            type="button"
            aria-label="Aushang entfernen"
            className="grid size-target place-items-center transition-colors hover:text-ink"
          >
            <Close />
          </button>
        </li>
      </ul>
      <button
        type="button"
        className="mt-auto flex min-h-target items-center gap-3 border-b-2 border-transparent px-3 transition-colors hover:text-ink"
      >
        <Plus />
        PDF hinzufügen
      </button>
    </section>
  );
}

function Chat({
  className,
  active,
  onCite,
}: {
  className: string;
  active: number;
  onCite: (number: number) => void;
}) {
  const cite = (number: number) => (
    <button
      type="button"
      aria-label={`Zitat ${number}, Arbeitszeitgesetz, Seite 3`}
      aria-current={number === active}
      onClick={() => onCite(number)}
      className="relative mx-1 rounded-edge border border-transparent bg-citation-soft px-2 py-1 text-caption font-medium text-citation tabular-nums transition-colors after:absolute after:top-1/2 after:left-1/2 after:size-target after:-translate-1/2 hover:bg-citation hover:text-on-fill aria-[current=true]:bg-citation aria-[current=true]:text-on-fill"
    >
      {number}
    </button>
  );

  return (
    <section
      aria-label="Chat"
      className={`min-h-0 flex-col bg-surface ${className}`}
    >
      <div className="flex-1 overflow-y-auto px-6 pt-8 pb-12 tablet:px-12 tablet:pt-(--content-top)">
        <div className="mx-auto grid max-w-reading gap-16">
          <Exchange question="Wie lang muss die Pause bei acht Stunden sein?">
            Mindestens 30 Minuten.{cite(1)} Du darfst sie aufteilen, in
            Abschnitte von mindestens 15 Minuten.{cite(2)} Länger als sechs
            Stunden am Stück geht es nicht ohne Pause.{cite(3)}
          </Exchange>
          <Exchange question="Und bei zehn?">
            45 Minuten, sobald es mehr als neun Stunden sind.{cite(4)}
          </Exchange>
        </div>
      </div>
      <form
        className="px-6 pb-8 tablet:px-12"
        onSubmit={(event) => event.preventDefault()}
      >
        <div className="mx-auto flex max-w-reading border-b-2 border-line-strong has-[input:focus]:border-ink">
          <input
            aria-label="Frage"
            placeholder="Frage"
            autoComplete="off"
            className="peer min-h-target min-w-0 flex-1 outline-none placeholder:text-ink-muted"
          />
          {/* Grün wird der Knopf erst, wenn es etwas zu senden gibt. */}
          <button
            type="submit"
            aria-label="Fragen"
            className="grid size-target place-items-center border border-transparent bg-accent text-on-fill transition-colors peer-placeholder-shown:bg-transparent peer-placeholder-shown:text-ink-muted hover:bg-accent-hover peer-placeholder-shown:hover:bg-transparent"
          >
            <ArrowUp />
          </button>
        </div>
      </form>
    </section>
  );
}

function Document({
  className,
  active,
  onClose,
}: {
  className: string;
  active: number;
  onClose: () => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);

  // Holt die Stelle ins obere Drittel, wenn sie nicht zu sehen ist. Scrollt nur diesen
  // Bereich, nie die ganze Seite.
  useEffect(() => {
    const view = scroller.current;
    const passage = view?.querySelector<HTMLElement>("[data-open]");
    if (!view || !passage) return;

    const top = passage.offsetTop - view.scrollTop;
    if (top < 0 || top + passage.offsetHeight > view.clientHeight)
      view.scrollTop = passage.offsetTop - view.clientHeight / 3;
  }, [active, className]);

  const passage = (number: number, text: string) => (
    <mark
      // Neuer Schlüssel startet die Animation neu, sobald die Stelle aktiv wird.
      key={`${number}-${number === active}`}
      data-open={number === active || undefined}
      className={`box-decoration-clone bg-citation-paper bg-no-repeat py-joint ${number === active ? "animate-mark bg-marker" : ""}`}
    >
      {number === active && (
        <span
          aria-hidden
          className="absolute -left-3 rounded-edge border border-transparent bg-citation px-2 py-1 font-sans text-caption font-medium text-on-fill tabular-nums"
        >
          {number}
        </span>
      )}
      {text}
    </mark>
  );

  return (
    <section
      aria-label="PDF"
      className={`min-h-0 flex-col gap-8 pt-4 bg-wood bg-grain bg-cover bg-center ${className}`}
    >
      <div className="flex min-h-target items-center justify-between pr-3 pl-6 text-label tabular-nums desktop:pr-9 desktop:pl-12">
        <span>
          <span className="sr-only">Seite </span>3
          <span className="text-ink-muted"> / 14</span>
        </span>
        <button
          type="button"
          aria-label="Zurück zum Chat"
          onClick={onClose}
          className="grid size-target place-items-center"
        >
          <Close />
        </button>
      </div>
      <div ref={scroller} className="flex-1 overflow-y-auto px-6 desktop:px-12">
        <article
          className="relative mx-auto grid min-h-full max-w-reading content-start gap-6 bg-paper px-8 py-12 text-label text-paper-ink shadow-page desktop:px-16 desktop:py-16"
          // Die Seite bringt wie ein echtes PDF ihre eigene Schrift mit.
          style={{
            fontFamily: "'Times New Roman', serif",
            fontStretch: "normal",
            lineHeight: 1.65,
          }}
        >
          <Paragraph title="§ 3 Arbeitszeit der Arbeitnehmer">
            Die werktägliche Arbeitszeit der Arbeitnehmer darf acht Stunden
            nicht überschreiten. Sie kann auf bis zu zehn Stunden nur verlängert
            werden, wenn innerhalb von sechs Kalendermonaten oder innerhalb von
            24 Wochen im Durchschnitt acht Stunden werktäglich nicht
            überschritten werden.
          </Paragraph>
          <Paragraph title="§ 4 Ruhepausen">
            Die Arbeit ist durch im voraus feststehende{" "}
            {passage(
              1,
              "Ruhepausen von mindestens 30 Minuten bei einer Arbeitszeit von mehr als sechs bis zu neun Stunden",
            )}{" "}
            und{" "}
            {passage(
              4,
              "45 Minuten bei einer Arbeitszeit von mehr als neun Stunden",
            )}{" "}
            insgesamt zu unterbrechen. Die Ruhepausen nach Satz 1 können{" "}
            {passage(
              2,
              "in Zeitabschnitte von jeweils mindestens 15 Minuten aufgeteilt werden.",
            )}{" "}
            {passage(
              3,
              "Länger als sechs Stunden hintereinander dürfen Arbeitnehmer nicht ohne Ruhepause beschäftigt werden.",
            )}
          </Paragraph>
          <Paragraph title="§ 5 Ruhezeit">
            (1) Die Arbeitnehmer müssen nach Beendigung der täglichen
            Arbeitszeit eine ununterbrochene Ruhezeit von mindestens elf Stunden
            haben.
          </Paragraph>
          <Paragraph title="§ 6 Nacht- und Schichtarbeit">
            (1) Die Arbeitszeit der Nacht- und Schichtarbeitnehmer ist nach den
            gesicherten arbeitswissenschaftlichen Erkenntnissen über die
            menschengerechte Gestaltung der Arbeit festzulegen.
          </Paragraph>
        </article>
      </div>
    </section>
  );
}

function Paragraph({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-3">
      <h3 className="text-center font-medium">{title}</h3>
      <p>{children}</p>
    </div>
  );
}

function Exchange({
  question,
  children,
}: {
  question: string;
  children: ReactNode;
}) {
  return (
    <article className="grid max-w-reading gap-4">
      <h2 className="text-title text-balance">{question}</h2>
      <div>{children}</div>
    </article>
  );
}

function Busy({ label }: { label: string }) {
  return (
    <div role="status" className="h-joint overflow-hidden bg-line">
      <div className="w-1/3 animate-busy border-t-2 border-busy" />
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function States() {
  return (
    <section
      aria-label="Zustände"
      className="grid grid-cols-1 gap-joint tablet:grid-cols-2"
    >
      <State>
        <button
          type="button"
          className="flex items-start gap-4 text-left text-display transition-colors hover:text-accent-hover"
        >
          <Plus className="mt-3 size-8 text-accent" />
          PDF hinzufügen
        </button>
      </State>
      <State>
        <Exchange question="Wie viele Stunden sind pro Woche erlaubt?">
          <div className="pt-3">
            <Busy label="Sucht in deinen Quellen" />
          </div>
        </Exchange>
      </State>
      <State>
        <Exchange question="Gilt das auch für Azubis?">
          <p className="text-danger">
            Das KI-Kontingent ist gerade aufgebraucht. Versuch es in einer
            Minute erneut.
          </p>
          <button
            type="button"
            className="mt-6 min-h-target rounded-edge border border-line-strong px-6 text-label transition-colors hover:border-ink"
          >
            Erneut versuchen
          </button>
        </Exchange>
      </State>
      <State>
        <Exchange question="Wie hoch ist der Mindestlohn?">
          <p className="text-no-match">
            {/* Eine Zitatmarke ohne Ziffer: Hier fehlt der Beleg. */}
            <span
              aria-hidden
              className="mr-3 inline-block size-6 rounded-edge border border-dashed border-no-match align-middle"
            />
            In deinen Quellen habe ich dazu nichts gefunden.
          </p>
        </Exchange>
      </State>
    </section>
  );
}

function State({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-[20rem] content-start bg-surface px-6 py-12 tablet:p-12">
      {children}
    </div>
  );
}
