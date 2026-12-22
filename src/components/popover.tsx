"use client";

import { Popover as BasePopover } from "@base-ui/react/popover";
import { useRef, type ReactElement, type ReactNode } from "react";
import { POPUP, POSITION } from "./popup";

/** Erklärung oder kleine Auswahl neben ihrem Auslöser. Schließt mit Escape oder einem Klick daneben. */
export function Popover({
  trigger,
  title,
  align,
  action,
  children,
}: {
  /** Ein `Button` oder `IconButton`. */
  trigger: ReactElement;
  title: ReactNode;
  align?: "start" | "center" | "end";
  /** Ein `Button`. */
  action?: ReactNode;
  children?: ReactNode;
}) {
  const popup = useRef<HTMLDivElement>(null);
  return (
    <BasePopover.Root>
      <BasePopover.Trigger render={trigger} />
      <BasePopover.Portal>
        <BasePopover.Positioner {...POSITION} align={align}>
          <BasePopover.Popup
            ref={popup}
            // Zuerst der Inhalt: Ein zweites Enter soll nicht gleich die Aktion auslösen.
            initialFocus={popup}
            className={`${POPUP} grid grid-cols-1 gap-1 p-4 text-pretty`}
          >
            <BasePopover.Title className="font-medium wrap-anywhere">
              {title}
            </BasePopover.Title>
            {children && (
              <BasePopover.Description
                render={<div />}
                className="text-ink-muted"
              >
                {children}
              </BasePopover.Description>
            )}
            {action && <div className="mt-2 grid">{action}</div>}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}
