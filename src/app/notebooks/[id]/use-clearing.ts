import { useState } from "react";
import { showToast } from "@/components/toast";

/** Fragt nach, leert den Verlauf und zeigt einen Fehler im Dialog. */
export function useClearing(clear: () => Promise<void>) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  return {
    ask() {
      setError(undefined);
      setOpen(true);
    },
    dialog: {
      open,
      onOpenChange: setOpen,
      title: "Verlauf leeren?",
      description:
        "Alle Fragen und Antworten in diesem Notebook werden endgültig gelöscht. Deine Dateien bleiben.",
      action: "Verlauf leeren",
      busy,
      error,
      async onConfirm() {
        setBusy(true);
        setError(undefined);
        try {
          await clear();
          setOpen(false);
          showToast("Verlauf geleert");
        } catch (cause) {
          console.error("Verlauf leeren gescheitert", cause);
          setError(
            "Das hat nicht geklappt, der Verlauf ist noch da. Versuch es erneut.",
          );
        } finally {
          setBusy(false);
        }
      },
    },
  };
}
