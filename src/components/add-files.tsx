import type { Ref } from "react";
import { Button } from "./button";
import { Plus } from "./icons";

/**
 * Steht unter den Kacheln und scrollt nicht mit: Hier kommen weitere Dateien dazu. Das Ablegen selbst nimmt
 * die ganze Seite an.
 */
export function AddFiles({
  ref,
  onClick,
}: {
  ref?: Ref<HTMLButtonElement>;
  onClick: () => void;
}) {
  return (
    <Button
      ref={ref}
      variant="outline"
      icon={<Plus />}
      onClick={onClick}
      className="shrink-0 border-dashed py-3 text-left -outline-offset-2"
    >
      Datei hinzufügen{" "}
      <span className="block text-caption font-normal text-ink-muted pointer-coarse:hidden">
        oder PDFs hierher ziehen
      </span>
    </Button>
  );
}
