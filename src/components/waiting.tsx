"use client";

import { useState, type ReactNode } from "react";
import { Mark } from "./mark";

/**
 * Hält den Platz für eine Antwort. Solange `busy` gilt, suchen die beiden Linien. Ist die
 * Antwort da, ziehen sie sich in die Mitte zurück, und an derselben Stelle blendet schon die
 * Antwort ein.
 */
export function Waiting({
  busy,
  label,
  children,
}: {
  busy: boolean;
  /** Was gerade passiert, zum Beispiel „Sucht in 3 Dateien“. Screenreader lesen es vor. */
  label: string;
  /** Die Antwort. */
  children?: ReactNode;
}) {
  // Eine Antwort, auf die niemand gewartet hat, erscheint ohne Bewegung.
  const [waited, setWaited] = useState(busy);
  if (busy && !waited) setWaited(true);

  return (
    <div className="grid grid-cols-1 items-start *:col-start-1 *:row-start-1">
      {waited && (
        <div className="pointer-events-none flex items-center gap-3 text-ink-muted">
          <Mark state={busy ? "busy" : "gone"} className="size-8" />
          <p role="status" className={busy ? "animate-appear" : "hidden"}>
            {busy && label}
          </p>
        </div>
      )}
      {!busy && (
        <div
          className={`grid grid-cols-1 gap-4 ${waited ? "animate-appear [animation-delay:var(--transition-duration-quick)]" : ""}`}
        >
          {children}
        </div>
      )}
    </div>
  );
}
