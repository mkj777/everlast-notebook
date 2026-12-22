"use client";

import { Popover as BasePopover } from "@base-ui/react/popover";
import type { ReactElement, ReactNode } from "react";
import { POPUP, POSITION } from "./popup";

/** Erklärung oder kleine Auswahl neben ihrem Auslöser. Schließt mit Escape oder einem Klick daneben. */
export function Popover({
  trigger,
  title,
  children,
}: {
  /** Ein `Button` oder `IconButton`. */
  trigger: ReactElement;
  title: string;
  children: ReactNode;
}) {
  return (
    <BasePopover.Root>
      <BasePopover.Trigger render={trigger} />
      <BasePopover.Portal>
        <BasePopover.Positioner {...POSITION}>
          <BasePopover.Popup className={`${POPUP} grid gap-1 p-4 text-pretty`}>
            <BasePopover.Title className="font-medium">
              {title}
            </BasePopover.Title>
            <BasePopover.Description
              render={<div />}
              className="text-ink-muted"
            >
              {children}
            </BasePopover.Description>
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}
