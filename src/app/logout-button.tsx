"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/button";
import { FAREWELL } from "@/components/intro-script";
import { Strands } from "@/components/strands";

/**
 * Das Formular geht sofort raus. Die Animation läuft, solange der Server arbeitet, und den
 * Rest spielt die Login-Seite, siehe intro-script.ts. Der Vorhang nimmt die Inhalte gleich
 * beim Klick aus dem Bild.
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

  const leave = () => {
    setLeaving(true);
    try {
      sessionStorage.setItem(FAREWELL, String(Date.now()));
    } catch {
      // Ohne Speicher endet die Animation mit dem Seitenwechsel.
    }
  };

  return (
    <form action="/logout" method="post" onSubmit={leave}>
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
    <div className="fixed inset-0 z-intro grid animate-cover place-items-center overflow-hidden bg-canvas">
      <div className="relative size-[10rem]">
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
