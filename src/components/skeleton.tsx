import type { CSSProperties, ReactNode } from "react";

/**
 * Umrisse, solange ein Bereich lädt. Jedes Skeleton benutzt dieselben Abstände, Größen und
 * Zeilenhöhen wie der echte Inhalt, damit beim Laden nichts springt. Ändert sich dort ein
 * Maß, ändert es sich auch hier.
 */

const TEXT = {
  caption: "text-caption",
  label: "text-label",
  body: "text-body",
  title: "text-title",
  /** Titel in der Übersicht, am Desktop größer. */
  notebook: "text-label tablet:text-title",
  latest: "text-title tablet:text-display",
};

/** Setzt ein: Was sofort da ist, zeigt gar kein Skeleton. Danach atmen die Umrisse versetzt. */
function Loading({
  label,
  className,
  children,
}: {
  label: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <div role="status" className="contents">
      <span className="sr-only">{label}</span>
      <div
        aria-hidden
        className={`animate-appear [animation-delay:120ms] ${className}`}
      >
        {children}
      </div>
    </div>
  );
}

/** Reihenfolge, in der die Umrisse atmen. So läuft die Bewegung sichtbar durch den Bereich. */
function wave(step: number): CSSProperties {
  return { animationDelay: `${step * 140}ms` };
}

const BONE = "animate-skeleton border border-transparent bg-surface-hover";

/** Eine Zeile Text: so hoch wie die echte Zeile, der Balken so hoch wie ihre Buchstaben. */
function Line({
  size,
  width,
  step = 0,
}: {
  size: keyof typeof TEXT;
  width: string;
  step?: number;
}) {
  return (
    <div className={`flex h-[1lh] items-center ${TEXT[size]}`}>
      <div
        className={`h-[0.7em] rounded-mark ${BONE}`}
        style={{ width, ...wave(step) }}
      />
    </div>
  );
}

const NAMES = ["80%", "95%", "65%", "85%", "70%", "90%"];

/** Der Titel in der Kopfzeile. */
export function TitleSkeleton() {
  return (
    <Loading
      label="Notebook wird geladen"
      className="w-full max-w-popover tablet:px-2"
    >
      <Line size="title" width="60%" />
    </Loading>
  );
}

/** Kacheln wie `FileTile`, direkt auf dem Grund, darunter der Platz von `AddFiles`. */
export function FilesSkeleton({ count = 4 }: { count?: number }) {
  return (
    <Loading
      label="Dateien werden geladen"
      className="grid grid-cols-2 content-start gap-2"
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="grid content-start gap-3 rounded-control border border-transparent bg-surface-raised p-3"
        >
          <div
            className={`aspect-[4/5] w-12 rounded-mark ${BONE}`}
            style={wave(index)}
          />
          <div className="grid gap-1">
            <Line
              size="label"
              width={NAMES[index % NAMES.length]!}
              step={index}
            />
            <Line size="caption" width="55%" step={index + 1} />
          </div>
        </div>
      ))}
      <div className="col-span-2 rounded-control border border-dashed border-line py-3">
        <div className="mx-auto w-1/2">
          <Line size="label" width="100%" step={count} />
          {/* Wie in `AddFiles`: Auf Touchgeräten fehlt die zweite Zeile. */}
          <div className="pointer-coarse:hidden">
            <Line size="caption" width="100%" step={count + 1} />
          </div>
        </div>
      </div>
    </Loading>
  );
}

/**
 * Raster der Übersicht. Ab `tablet` so viele Spalten, wie hineinpassen; leere fallen weg. Das zuletzt benutzte
 * Notebook belegt zwei, ein einzelnes damit die ganze Breite.
 */
export const NOTEBOOK_GRID =
  "grid grid-cols-2 gap-2 tablet:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))] desktop:grid-cols-[repeat(auto-fit,minmax(18rem,1fr))]";

/** Kacheln wie `NotebookTile`: das zuletzt benutzte Notebook groß, daneben weitere. */
export function NotebooksSkeleton({ count = 3 }: { count?: number }) {
  return (
    <Loading label="Notebooks werden geladen" className={NOTEBOOK_GRID}>
      <div className="col-span-2 flex h-[13rem] gap-4 overflow-hidden rounded-panel bg-surface px-4 pt-4 tablet:h-[21rem] tablet:gap-8 tablet:px-6 tablet:pt-6">
        <div
          className={`w-[8rem] shrink-0 rounded-t-paper tablet:w-[15rem] ${BONE}`}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-3 pb-2 tablet:pb-3">
          <Line size="latest" width="70%" />
          <Line size="label" width="85%" step={1} />
          <div className="mt-auto flex min-h-target items-center">
            <div className="flex-1">
              <Line size="caption" width="5rem" step={1} />
            </div>
          </div>
        </div>
      </div>
      {Array.from({ length: count - 1 }, (_, index) => (
        <div
          key={index}
          className="flex h-[14rem] flex-col rounded-panel bg-surface px-4 pt-4 tablet:h-[21rem] tablet:px-6 tablet:pt-6"
        >
          <div
            className={`min-h-0 w-24 flex-1 rounded-t-paper tablet:w-[11rem] ${BONE}`}
            style={wave(index + 1)}
          />
          <div className="pt-3 pb-1 tablet:pb-2">
            <Line
              size="notebook"
              width={["75%", "60%"][index % 2]!}
              step={index + 2}
            />
            <div className="flex min-h-target items-center">
              <div className="flex-1">
                <Line size="caption" width="5rem" step={index + 2} />
              </div>
            </div>
          </div>
        </div>
      ))}
    </Loading>
  );
}

/** Die Zusammenfassung einer Datei: ein Absatz. */
export function SummarySkeleton() {
  return (
    <Loading label="Überblick entsteht" className="grid">
      {["97%", "92%", "99%", "46%"].map((width, index) => (
        <Line key={width} size="body" width={width} step={index} />
      ))}
    </Loading>
  );
}

/** Das Thema einer Datei: eine Zeile unter ihrem Namen. */
export function TopicSkeleton() {
  return (
    <Loading label="Überblick entsteht" className="grid">
      <Line size="label" width="60%" />
    </Loading>
  );
}

/** Frage rechts, Antwort links, darunter Belege. */
export function ChatSkeleton() {
  return (
    <Loading
      label="Verlauf wird geladen"
      className="mx-auto grid w-full max-w-reading gap-10"
    >
      {["62%", "40%"].map((question, index) => (
        <div key={question} className="grid grid-cols-1 gap-4">
          <div
            className={`ml-8 justify-self-end rounded-panel px-4 py-2 ${BONE}`}
            style={{ width: question, ...wave(index * 3) }}
          >
            <div className="h-[1lh]" />
          </div>
          <div>
            <Line size="body" width="96%" step={index * 3 + 1} />
            <Line size="body" width="58%" step={index * 3 + 1} />
          </div>
          <div className="grid gap-2">
            {["80%", "68%"].map((quote, position) => (
              <div
                key={quote}
                className="flex gap-3 rounded-control border border-line px-3 py-3"
              >
                <Line size="label" width="0.6em" step={index * 3 + 2} />
                <div className="grid min-w-0 flex-1 gap-1">
                  <Line
                    size="label"
                    width={quote}
                    step={index * 3 + 2 + position}
                  />
                  <Line
                    size="caption"
                    width="35%"
                    step={index * 3 + 2 + position}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </Loading>
  );
}

const PARAGRAPHS = [
  ["100%", "94%", "98%", "91%", "42%"],
  ["97%", "100%", "88%", "95%", "63%"],
  ["93%", "99%", "51%"],
];

/**
 * Die Seite im Dokumentbereich. Gedämpft statt hell wie Papier: Eine leere helle Fläche wäre
 * das Auffälligste im Bild, obwohl es noch nichts zu lesen gibt.
 */
export function DocumentSkeleton() {
  return (
    <Loading
      label="Dokument wird geladen"
      className="mx-auto grid w-full max-w-reading gap-4 rounded-paper bg-surface-raised px-6 py-8 tablet:p-12"
    >
      {PARAGRAPHS.map((lines, index) => (
        <div key={index} className="grid gap-2 pb-3">
          <div className="mx-auto w-1/2">
            <Line size="body" width="100%" step={index * 2} />
          </div>
          <div>
            {lines.map((width, line) => (
              <Line key={line} size="body" width={width} step={index * 2 + 1} />
            ))}
          </div>
        </div>
      ))}
    </Loading>
  );
}
