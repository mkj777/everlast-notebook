import { useState } from "react";
import { showToast } from "@/components/toast";
import type { Notebook } from "@/modules/notebooks/domain/notebook";
import { deleteNotebookAction } from "./actions";

type Target = Notebook & { sourceCount: number };

/** Fragt nach, löscht und zeigt einen Fehler im Dialog. */
export function useNotebookRemoval(onRemoved: (notebookId: string) => void) {
  // Das Notebook bleibt stehen, während der Dialog ausblendet.
  const [target, setTarget] = useState<Target>();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  return {
    ask(notebook: Target) {
      setTarget(notebook);
      setError(undefined);
      setOpen(true);
    },
    dialog: {
      open,
      onOpenChange: setOpen,
      title: `„${target?.title ?? ""}“ löschen?`,
      description: target?.sourceCount
        ? `Das Notebook wird mit ${countFiles(target.sourceCount)} und dem Chat endgültig gelöscht.`
        : "Das Notebook enthält keine Dateien. Es wird endgültig gelöscht.",
      action: "Notebook löschen",
      busy,
      error,
      async onConfirm() {
        if (!target) return;
        setBusy(true);
        setError(undefined);
        const result = await deleteNotebookAction(target.id).catch(
          () => "failed" as const,
        );
        setBusy(false);
        if (result === "failed")
          return setError(
            "Das hat nicht geklappt, das Notebook ist noch da. Versuch es erneut.",
          );
        // „not_found“ heißt: Es ist schon weg, zum Beispiel aus einem anderen Tab gelöscht.
        setOpen(false);
        showToast("Notebook gelöscht");
        onRemoved(target.id);
      },
    },
  };
}

export const countFiles = (count: number) =>
  count === 1 ? "1 Datei" : `${count} Dateien`;
