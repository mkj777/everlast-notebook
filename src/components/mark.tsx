"use client";

import { useLayoutEffect, useRef, useState } from "react";

/** Eine Linie von ihrem äußeren Ende bis zum Treffpunkt in der Mitte. */
export const STRAND = "M4.5 27C4.5 13 8.5 5 15.5 5C22.5 5 23 16 16 16";
/** Der Weg geht jenseits der Mitte auf der Bahn der anderen Linie weiter. */
const TRACK = `${STRAND}C9 16 9.5 27 16.5 27C23.5 27 27.5 19 27.5 5`;
/** Gedreht um die Mitte ergibt dieselbe Bahn die zweite Linie. */
export const OPPOSITE = "rotate(180 16 16)";

const TONES = {
  /** Frage hell, Quelle grün. */
  duo: "[--mark-question:var(--color-ink)] [--mark-source:var(--color-accent)]",
  /** In einem Button: beide in der Farbe der Schrift, die Quelle schwächer. */
  mono: "[--mark-question:currentColor] [--mark-source:color-mix(in_srgb,currentColor_55%,transparent)]",
  /** Groß als Fläche, kaum heller als der Bereich dahinter. */
  quiet:
    "[--mark-question:var(--color-surface-hover)] [--mark-source:var(--color-accent-soft)]",
};

/** Wo die Linien nach der Suche enden. Auf der Bahn ist die Mitte bei 50 von 100. */
const ENDS = {
  still: { strokeDasharray: "50 200", strokeDashoffset: "0" },
  apart: { strokeDasharray: "50 200", strokeDashoffset: "0" },
  gone: { strokeDasharray: "0 200", strokeDashoffset: "-50" },
};

export type MarkState = "busy" | keyof typeof ENDS;

/**
 * Das Zeichen: Frage und Quelle, zwei Linien, die sich an der belegten Stelle treffen.
 * Immer Schmuck neben Text, deshalb für Screenreader unsichtbar.
 */
export function Mark({
  state = "still",
  tone = "duo",
  className = "",
  draw = false,
  landing = false,
}: {
  /**
   * `still` ruht. `busy` sucht: Die Linien laufen zur anderen Seite und zurück. `apart`
   * findet nicht zusammen. `gone` zieht sich in die Mitte zurück.
   */
  state?: MarkState;
  tone?: keyof typeof TONES;
  className?: string;
  /** Zeichnet sich beim Erscheinen. */
  draw?: boolean;
  /** Hier landet das Zeichen aus dem Auftakt, siehe intro.tsx. */
  landing?: boolean;
}) {
  const svg = useRef<SVGSVGElement>(null);
  // Bleibt an, bis die Linien aus der laufenden Suche heraus an ihrem Ende angekommen sind.
  const [seeking, setSeeking] = useState(state === "busy");
  if (state === "busy" && !seeking) setSeeking(true);

  useLayoutEffect(() => {
    if (state === "busy" || !seeking || !svg.current) return;
    const endings = [...svg.current.querySelectorAll("path")].map((path) => {
      // Dauer und Verlauf kommen aus den Klassen, damit auch hier die Tokens gelten.
      const style = getComputedStyle(path);
      // Ohne Startwert übernimmt der Browser die Stelle, an der die Linie gerade ist.
      return path.animate(ENDS[state], {
        duration: parseFloat(style.transitionDuration) * 1000,
        easing: style.transitionTimingFunction,
        fill: "forwards",
      });
    });
    let current = true;
    void Promise.allSettled(endings.map(({ finished }) => finished)).then(
      () => current && setSeeking(false),
    );
    return () => {
      current = false;
      for (const ending of endings) ending.cancel();
    };
  }, [state, seeking]);

  const motion = seeking ? "animate-seek" : draw ? "animate-draw" : "";
  const strand = `${motion} transition-[stroke] duration-flow ease-flow`;
  const shift = "transition-[translate] duration-flow ease-flow";
  return (
    <svg
      ref={svg}
      viewBox="0 0 32 32"
      fill="none"
      strokeWidth="3"
      strokeLinecap="round"
      aria-hidden
      data-mark={landing ? "landing" : undefined}
      className={`shrink-0 overflow-visible transition-opacity duration-flow ${TONES[tone]} ${state === "gone" ? "opacity-0" : ""} ${landing ? "in-data-intro:opacity-0 in-data-intro:transition-none" : ""} ${className}`}
    >
      <g
        className={`${shift} ${state === "apart" ? "-translate-x-[1.5px] -translate-y-[1px]" : ""}`}
      >
        <path
          d={TRACK}
          pathLength={100}
          strokeDasharray="50 200"
          className={`stroke-(--mark-question) ${strand}`}
        />
      </g>
      <g
        className={`${shift} ${state === "apart" ? "translate-x-[1.5px] translate-y-[1px]" : ""}`}
      >
        <path
          d={TRACK}
          pathLength={100}
          strokeDasharray="50 200"
          transform={OPPOSITE}
          className={`stroke-(--mark-source) ${strand} ${seeking ? "[animation-delay:320ms]" : ""}`}
        />
      </g>
    </svg>
  );
}
