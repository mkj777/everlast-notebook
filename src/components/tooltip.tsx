"use client";

import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import type { ReactElement } from "react";
import { POPUP, POSITION } from "./popup";

/**
 * Zeigt den Namen eines Symbols bei Maus und Tastaturfokus. Auf Touchgeräten und für
 * Screenreader gibt es ihn nicht: Das Symbol braucht trotzdem ein `aria-label`.
 */
export function Tooltip({
  label,
  children,
  inToast,
}: {
  label: string;
  children: ReactElement;
  /** Auf `z-toast`: Das Portal entsteht erst beim Öffnen und liegt so über allen Toasts. */
  inToast?: boolean;
}) {
  return (
    <BaseTooltip.Root>
      <BaseTooltip.Trigger render={children} />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner
          {...POSITION}
          className={inToast ? "z-toast" : POSITION.className}
        >
          <BaseTooltip.Popup
            className={`${POPUP} px-3 py-2 wrap-anywhere hyphens-auto`}
          >
            {label}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}
