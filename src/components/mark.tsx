"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { OPPOSITE, TRACK } from "./mark-path";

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
  // Nach der ersten Suche nicht noch einmal zeichnen.
  const [drawing, setDrawing] = useState(draw);
  if (state === "busy" && !seeking) {
    setSeeking(true);
    setDrawing(false);
  }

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

  // Nach dem Abmelden laufen erst die alten Linien hinaus, dann zeichnen sich die neuen.
  const drawn =
    "animate-draw in-data-[intro=part]:[animation-play-state:paused]";
  const motion = seeking ? "animate-seek" : drawing ? drawn : "";
  // `gone` macht schnell Platz für das, was an seine Stelle tritt.
  const pace = state === "gone" ? "duration-move" : "duration-flow";
  const strand = `${motion} transition-[stroke] ease-flow ${pace}`;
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
      className={`shrink-0 overflow-visible transition-opacity ${TONES[tone]} ${state === "gone" ? "opacity-0 duration-move" : "duration-flow"} ${landing ? "in-data-[intro=land]:invisible in-data-[intro=part]:opacity-0 in-data-[intro=play]:opacity-0" : ""} ${className}`}
    >
      <g
        className={`${shift} ${state === "apart" ? "-translate-x-[2.5px] -translate-y-[2px]" : ""}`}
      >
        <path
          d={TRACK}
          pathLength={100}
          strokeDasharray="50 200"
          className={`stroke-(--mark-question) ${strand}`}
        />
      </g>
      <g
        className={`${shift} ${state === "apart" ? "translate-x-[2.5px] translate-y-[2px]" : ""}`}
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
