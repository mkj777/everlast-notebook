"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { TextField } from "@/components/field";
import type { Notebook } from "@/modules/notebooks/domain/notebook";
import { MAX_TITLE_LENGTH, parseTitle } from "@/modules/notebooks/domain/title";
import { renameNotebookAction, type RenameResult } from "./actions";

const MESSAGES: Record<Exclude<RenameResult, "ok"> | "failed", string> = {
  empty: "Gib einen Titel ein.",
  too_long: `Der Titel darf höchstens ${MAX_TITLE_LENGTH} Zeichen lang sein.`,
  not_found: "Dieses Notebook gibt es nicht mehr.",
  failed: "Das hat nicht geklappt. Versuch es erneut.",
};

/** Ersetzt den Titel, solange man ihn ändert. Enter oder Verlassen speichert, Escape bricht ab. */
export function TitleField({
  notebook,
  onDone,
}: {
  notebook: Notebook;
  /** Nach der Tastatur braucht der Fokus einen neuen Platz. Nach der Maus hat er ihn schon. */
  onDone: (how: { byKeyboard: boolean }) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  // Der Titel beim Öffnen. Während man schreibt, kann der automatische dazukommen. Wer dann nichts geändert
  // hat, soll ihn nicht mit dem alten überschreiben.
  const [before] = useState(notebook.title);
  const [error, setError] = useState<keyof typeof MESSAGES>();
  const [saving, startSaving] = useTransition();
  // Verschwindet das Feld oder speichert es schon, meldet der Browser trotzdem noch, dass es den Fokus verliert.
  const settled = useRef(false);

  useEffect(() => {
    // Beim nächsten Öffnen beginnt alles neu, auch wenn React das Feld behalten hat.
    settled.current = false;
    input.current?.focus();
    input.current?.select();
  }, []);

  const close = (byKeyboard: boolean) => {
    settled.current = true;
    onDone({ byKeyboard });
  };

  const save = (byKeyboard: boolean) => {
    if (settled.current) return;
    const parsed = parseTitle(input.current?.value ?? "");
    if ("error" in parsed) return setError(parsed.error);
    if (parsed.title === before) return close(byKeyboard);
    settled.current = true;
    setError(undefined);
    startSaving(async () => {
      const result = await renameNotebookAction(
        notebook.id,
        parsed.title,
      ).catch(() => "failed" as const);
      // Nach dem await braucht React die Transition noch einmal, damit Titel und Feld zusammen wechseln.
      startSaving(() => {
        if (result === "ok") return close(byKeyboard);
        settled.current = false;
        setError(result);
      });
    });
  };

  return (
    <TextField
      ref={input}
      label="Titel"
      hideLabel
      defaultValue={before}
      error={error && MESSAGES[error]}
      autoComplete="off"
      readOnly={saving}
      aria-busy={saving}
      onBlur={() => save(false)}
      onKeyDown={(event) => {
        // Enter und Escape gehören der Eingabehilfe, solange sie offen ist, zum Beispiel bei Japanisch.
        if (event.nativeEvent.isComposing || saving) return;
        if (event.key === "Enter") save(true);
        if (event.key === "Escape") close(true);
      }}
    />
  );
}
