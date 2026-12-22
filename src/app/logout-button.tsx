"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/button";
import { Strands } from "@/components/strands";

/**
 * Das Formular geht sofort raus, die Animation läuft nur, solange der Server arbeitet. Der
 * Vorhang nimmt die Inhalte gleich beim Klick aus dem Bild.
 */
export function LogoutButton() {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    // Holt der Browser die Seite über „Zurück“ aus seinem Speicher, entscheidet der Server neu.
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) location.reload();
    };
    addEventListener("pageshow", restore);
    return () => removeEventListener("pageshow", restore);
  }, []);

  return (
    <form action="/logout" method="post" onSubmit={() => setLeaving(true)}>
      <Button type="submit" busy={leaving}>
        Abmelden
      </Button>
      {leaving && createPortal(<Farewell />, document.body)}
    </form>
  );
}

/** Der Auftakt rückwärts: Die beiden Linien laufen aus dem Zeichen hinaus. */
export function Farewell() {
  return (
    <div className="fixed inset-0 z-intro grid place-items-center overflow-hidden">
      <div className="absolute inset-0 animate-cover bg-canvas" />
      <div className="relative size-32">
        <Strands motion="animate-part" />
      </div>
      <p
        role="status"
        className="absolute animate-appear text-ink-muted [animation-delay:900ms]"
      >
        Du wirst abgemeldet
      </p>
    </div>
  );
}
