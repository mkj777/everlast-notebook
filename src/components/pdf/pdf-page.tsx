import { memo, useEffect, useRef, useState, type CSSProperties } from "react";
import type { Rect } from "./passage-marks";
import type { Pdf } from "./pdfjs";

/** Was von einer Stelle auf dieser Seite liegt. */
export type PageMark = {
  number: number;
  rects: Rect[];
  /** Die offene Stelle. */
  current: boolean;
  /** Hier beginnt sie, hier steht ihre Ziffer. */
  first: boolean;
};

type Props = {
  pdf: Pdf;
  number: number;
  /** Breite auf dem Bildschirm in CSS-Pixeln. */
  width: number;
  marks: PageMark[] | undefined;
  onPainted: (number: number) => void;
};

/** Hält den Platz einer Seite frei. Gezeichnet ist sie nur, solange sie in der Nähe ist. */
export const PdfPage = memo(function PdfPage({
  near,
  ...props
}: Props & { near: boolean }) {
  const size = props.pdf.pages[props.number - 1]!.getViewport({ scale: 1 });
  return (
    <div
      role="group"
      aria-label={`Seite ${props.number}`}
      data-page={props.number}
      // Dunkel, bis etwas zu sehen ist: Eine leere helle Seite wäre das Auffälligste im Bild.
      className="relative rounded-paper bg-surface-raised"
      style={{ aspectRatio: `${size.width} / ${size.height}` }}
    >
      {near && props.width > 0 && <Painted {...props} />}
    </div>
  );
});

function Painted({ pdf, number, width, marks = [], onPainted }: Props) {
  const page = pdf.pages[number - 1]!;
  const text = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"painted" | "failed">();

  useEffect(() => {
    const container = text.current!;
    const { done, cancel } = pdf.layText(page, container);
    // Ohne Text bleibt das Bild der Seite. Meistens wurde nur abgebrochen.
    done.catch(() => {});
    return () => {
      cancel();
      container.replaceChildren();
    };
  }, [pdf, page]);

  // Ändert sich die Breite, bleibt das alte Bild stehen, bis das neue fertig ist.
  useEffect(() => {
    let stopped = false;
    const canvas = document.createElement("canvas");
    canvas.className = "size-full";
    const { done, cancel } = pdf.paint(page, canvas, width);
    done.then(
      () => {
        if (stopped) return release(canvas);
        release(picture.current?.querySelector("canvas"));
        picture.current?.replaceChildren(canvas);
        setState("painted");
        onPainted(number);
      },
      (error) => {
        release(canvas);
        if (stopped) return;
        console.error(`Seite ${number} nicht gezeichnet`, error);
        setState("failed");
        onPainted(number);
      },
    );
    return () => {
      stopped = true;
      cancel();
    };
  }, [pdf, page, number, width, onPainted]);

  useEffect(() => {
    const container = picture.current!;
    return () => {
      release(container.querySelector("canvas"));
      container.replaceChildren();
      page.cleanup();
    };
  }, [page]);

  const start = marks.find(({ current, first }) => current && first);
  return (
    <>
      {state === "failed" && (
        <p className="absolute inset-0 grid place-content-center p-6 text-label text-ink-muted">
          Diese Seite lässt sich nicht anzeigen.
        </p>
      )}
      <div
        className={`absolute inset-0 isolate overflow-hidden rounded-paper bg-paper ${state === "painted" ? "animate-cover" : "invisible"}`}
      >
        {state === "painted" &&
          marks.map(({ number, rects, current }) =>
            rects.map((rect, index) => (
              <div
                // Neuer Schlüssel startet die Animation neu, sobald die Stelle offen ist.
                key={`${number}-${index}-${current}`}
                data-passage={number}
                data-current={current || undefined}
                className={`absolute bg-citation-paper bg-no-repeat forced-color-adjust-none ${current ? "z-sticky animate-mark bg-marker" : ""}`}
                style={inPercent(rect)}
              />
            )),
          )}
        <div
          ref={text}
          className="pdf-text z-sticky"
          style={
            {
              "--total-scale-factor":
                width / page.getViewport({ scale: 1 }).width,
            } as CSSProperties
          }
        />
        {/* Das Bild liegt oben und wird multipliziert. So bleibt die Schrift über Papier, Stelle und Auswahl schwarz. */}
        <div
          ref={picture}
          aria-hidden
          className="pointer-events-none absolute inset-0 z-sticky mix-blend-multiply"
        />
      </div>
      {state === "painted" && start && (
        <span
          aria-hidden
          className="absolute -left-3 min-w-6 rounded-mark border border-transparent bg-citation px-1 py-1 text-center text-caption font-medium text-on-fill tabular-nums"
          style={{ top: `${start.rects[0]!.top}%` }}
        >
          {start.number}
        </span>
      )}
    </>
  );
}

/** Gibt den Speicher gleich frei. Safari wartet sonst auf die Garbage Collection und zeichnet irgendwann nichts mehr. */
function release(canvas: HTMLCanvasElement | null | undefined) {
  if (canvas) canvas.width = canvas.height = 0;
}

const inPercent = ({ left, top, width, height }: Rect) => ({
  left: `${left}%`,
  top: `${top}%`,
  width: `${width}%`,
  height: `${height}%`,
});
