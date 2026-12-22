"use client";

import { LogOut, UserRound } from "lucide-react";
import {
  useEffect,
  useId,
  useState,
  type DragEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Button, IconButton } from "@/components/button";
import { FAREWELL } from "@/components/intro-script";
import { Popover } from "@/components/popover";
import { Strands } from "@/components/strands";

/**
 * Steht auf jeder Seite an derselben Stelle. Was oben rechts liegt, hält ihm mit `pr-16` oder
 * `pt-[3.75rem]` den Platz frei, siehe docs/design-system.md.
 *
 * Beim Abmelden geht das Formular sofort raus. Die Animation läuft, solange der Server
 * arbeitet, und den Rest spielt die Login-Seite, siehe intro-script.ts. Der Vorhang nimmt die
 * Inhalte gleich beim Klick aus dem Bild. Formular und Vorhang liegen außerhalb des Popovers:
 * Es darf sich dabei schließen.
 */
export function ProfileButton({ email }: { email: ReactNode }) {
  const [leaving, setLeaving] = useState(false);
  const form = useId();

  useEffect(() => {
    // Holt der Browser die Seite über „Zurück“ aus seinem Speicher, entscheidet der Server neu.
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) location.reload();
    };
    addEventListener("pageshow", restore);
    return () => removeEventListener("pageshow", restore);
  }, []);

  const leave = (event: FormEvent) => {
    if (leaving) return event.preventDefault();
    setLeaving(true);
    try {
      sessionStorage.setItem(FAREWELL, String(Date.now()));
    } catch {
      // Ohne Speicher endet die Animation mit dem Seitenwechsel.
    }
  };

  return (
    <div
      className="absolute top-4 right-4 z-sticky"
      onDragOver={refuseDrop}
      onDrop={refuseDrop}
    >
      <Popover
        align="end"
        trigger={
          <IconButton label="Profil" variant="standard">
            <UserRound aria-hidden className="size-icon" />
          </IconButton>
        }
        title={email}
        action={
          <Button
            type="submit"
            form={form}
            variant="outline"
            icon={<LogOut aria-hidden className="size-icon" />}
            busy={leaving}
          >
            Abmelden
          </Button>
        }
      />
      <form id={form} action="/logout" method="post" onSubmit={leave} />
      {leaving && createPortal(<Farewell />, document.body)}
    </div>
  );
}

/** Eine Datei, die hier statt im Notebook landet, würde der Browser statt der App öffnen. */
function refuseDrop(event: DragEvent) {
  event.preventDefault();
  event.dataTransfer.dropEffect = "none";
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
