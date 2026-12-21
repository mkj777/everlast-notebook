import type { ReactNode } from "react";

/**
 * Die drei Bereiche der App im Kleinen, nur aus Tokens. Das ist ein Muster und keine
 * Komponente: Die Bausteine der App entstehen auf Base UI unter src/components.
 */
export function Scene() {
  return (
    <section
      aria-label="Tokens im Zusammenspiel"
      className="grid grid-cols-1 overflow-hidden rounded-panel border tablet:grid-cols-[var(--container-rail)_minmax(0,1fr)] desktop:grid-cols-[var(--container-rail)_minmax(0,1fr)_minmax(0,1fr)]"
    >
      <Sources />
      <Chat />
      <Viewer />
    </section>
  );
}

function Sources() {
  return (
    <div className="grid content-start gap-4 border-b p-4 tablet:border-r tablet:border-b-0">
      <h2 className="text-title">Quellen</h2>
      <ul className="grid gap-1">
        <Source name="Arbeitszeitgesetz.pdf" selected>
          <Status className="bg-success" />
          <span className="text-success">Bereit</span>, 14 Seiten
        </Source>
        <Source name="Betriebsvereinbarung_Gleitzeit_2026.pdf">
          <Status className="animate-busy bg-busy" />
          <span className="text-busy">Wird verarbeitet</span>
        </Source>
        <Source name="Aushang_Scan.pdf">
          <Status className="bg-danger" />
          <span className="text-danger">
            Enthält keinen lesbaren Text. Lade eine Version mit Text hoch.
          </span>
        </Source>
      </ul>
      <button
        type="button"
        className="min-h-target rounded-control border border-line-strong px-4 text-label font-semibold transition-colors hover:bg-surface"
      >
        PDF hochladen
      </button>
    </div>
  );
}

function Source({
  name,
  selected = false,
  children,
}: {
  name: string;
  selected?: boolean;
  children: ReactNode;
}) {
  return (
    <li
      className={`grid gap-1 rounded-control px-3 py-2 ${selected ? "bg-accent-soft" : ""}`}
    >
      <span className="text-label font-semibold wrap-anywhere">{name}</span>
      <span className="text-caption text-ink-muted">{children}</span>
    </li>
  );
}

/** Der Punkt pulsiert, die Schrift nie: Halb durchsichtig wäre sie zu blass. */
function Status({ className }: { className: string }) {
  return (
    <span
      className={`mr-2 inline-block size-2 rounded-full ${className}`}
      aria-hidden
    />
  );
}

function Chat() {
  return (
    <div className="grid content-start gap-8 bg-surface p-4 tablet:p-6">
      <p className="max-w-reading justify-self-end rounded-control bg-accent-soft px-4 py-3">
        Wie lang muss die Pause sein, wenn ich acht Stunden arbeite?
      </p>
      <div className="grid max-w-reading gap-4">
        <p>
          Mindestens 30 Minuten.
          <Citation number={1} /> Du kannst sie aufteilen, solange jeder
          Abschnitt mindestens 15 Minuten dauert.
          <Citation number={2} />
        </p>
        <ol className="grid text-label">
          <Evidence number={1} page={6} />
          <Evidence number={2} page={6} />
        </ol>
      </div>
      <div className="flex gap-2">
        <input
          aria-label="Frage"
          placeholder="Frage zu deinen Quellen"
          className="min-h-target min-w-0 flex-1 rounded-control border border-line-strong bg-surface px-3 placeholder:text-ink-muted"
        />
        <button
          type="button"
          className="min-h-target rounded-control border border-transparent bg-accent px-4 text-label font-semibold text-on-fill transition-colors hover:bg-accent-hover"
        >
          Fragen
        </button>
      </div>
    </div>
  );
}

/** Bleibt `inline`, damit die Marke nie ohne das Wort davor in die nächste Zeile rutscht. */
function Citation({ number }: { number: number }) {
  return (
    <a
      href={`#stelle-${number}`}
      aria-label={`Zitat ${number}: Arbeitszeitgesetz.pdf, Seite 6`}
      className="ml-1 bg-marker px-2 py-1 bg-no-repeat text-label font-semibold text-citation tabular-nums hover:bg-marker-active"
    >
      {number}
    </a>
  );
}

function Evidence({ number, page }: { number: number; page: number }) {
  return (
    <li>
      <a
        href={`#stelle-${number}`}
        className="flex min-h-target items-center gap-2 rounded-control px-2 transition-colors hover:bg-surface-hover"
      >
        <span className="w-3 font-semibold text-citation">{number}</span>
        <span className="min-w-0 truncate">Arbeitszeitgesetz.pdf</span>
        <span className="shrink-0 text-ink-muted">Seite {page}</span>
      </a>
    </li>
  );
}

function Viewer() {
  return (
    <div className="grid content-start gap-4 bg-surface-sunken p-4 tablet:col-span-2 tablet:p-6 desktop:col-span-1">
      <p className="text-label">
        <span className="font-semibold">Arbeitszeitgesetz.pdf</span>, Seite 6
        von 14
      </p>
      <article className="mx-auto grid max-w-reading gap-4 rounded-page bg-surface p-6 font-source text-quote shadow-page tablet:p-8">
        <h3 className="font-semibold">§ 4 Ruhepausen</h3>
        <p>
          <Passage number={1}>
            Die Arbeit ist durch im voraus feststehende Ruhepausen von
            mindestens 30 Minuten bei einer Arbeitszeit von mehr als sechs bis
            zu neun Stunden
          </Passage>{" "}
          und 45 Minuten bei einer Arbeitszeit von mehr als neun Stunden
          insgesamt zu unterbrechen.{" "}
          <Passage number={2}>
            Die Ruhepausen nach Satz 1 können in Zeitabschnitte von jeweils
            mindestens 15 Minuten aufgeteilt werden.
          </Passage>{" "}
          Länger als sechs Stunden hintereinander dürfen Arbeitnehmer nicht ohne
          Ruhepause beschäftigt werden.
        </p>
      </article>
    </div>
  );
}

function Passage({
  number,
  children,
}: {
  number: number;
  children: ReactNode;
}) {
  return (
    <mark
      id={`stelle-${number}`}
      className="scroll-mt-16 bg-marker box-decoration-clone bg-no-repeat px-1 underline decoration-citation decoration-1 underline-offset-4 target:animate-mark target:bg-marker-active target:decoration-2"
    >
      {children}
    </mark>
  );
}

export function States() {
  return (
    <section className="grid gap-6">
      <h2 className="text-heading">Zustände</h2>
      <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
        <State name="Leer">
          <div className="grid justify-items-start gap-3">
            <h3 className="text-title">Noch keine Quellen</h3>
            <p>Lade ein PDF hoch, dann kannst du Fragen dazu stellen.</p>
            <button
              type="button"
              className="min-h-target rounded-control border border-transparent bg-accent px-4 text-label font-semibold text-on-fill transition-colors hover:bg-accent-hover"
            >
              PDF hochladen
            </button>
          </div>
        </State>
        <State name="Lädt">
          <div role="status" className="grid gap-3">
            <p className="text-label text-busy">Sucht in 3 Quellen</p>
            <div className="grid animate-busy gap-2">
              <div className="h-4 rounded-page bg-line" />
              <div className="h-4 rounded-page bg-line" />
              <div className="h-4 w-1/2 rounded-page bg-line" />
            </div>
          </div>
        </State>
        <State name="Fehler">
          <div className="grid justify-items-start gap-3 rounded-control bg-danger-soft p-4">
            <p>
              <strong className="font-semibold text-danger">
                Keine Antwort bekommen.
              </strong>{" "}
              Das KI-Kontingent ist gerade aufgebraucht, versuch es in einer
              Minute erneut.
            </p>
            <button
              type="button"
              className="min-h-target rounded-control border border-line-strong bg-surface px-4 text-label font-semibold transition-colors hover:bg-surface-hover"
            >
              Erneut versuchen
            </button>
          </div>
        </State>
        <State name="Keine Treffer">
          <div className="grid gap-1 rounded-control border border-dashed border-no-match bg-no-match-soft p-4">
            <p className="font-semibold text-no-match">
              In deinen Quellen habe ich dazu nichts gefunden.
            </p>
            <p>
              Formuliere die Frage anders oder lade eine Quelle hoch, die das
              Thema behandelt.
            </p>
          </div>
        </State>
      </div>
    </section>
  );
}

function State({ name, children }: { name: string; children: ReactNode }) {
  return (
    <figure className="grid content-start gap-2">
      <figcaption className="text-label text-ink-muted">{name}</figcaption>
      <div className="rounded-control bg-surface p-4 tablet:p-6">
        {children}
      </div>
    </figure>
  );
}
