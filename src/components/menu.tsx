"use client";

import { Menu as BaseMenu } from "@base-ui/react/menu";
import type { ComponentProps, ReactElement, ReactNode } from "react";
import { POPUP, POSITION } from "./popup";

export function Menu({
  trigger,
  finalFocus,
  children,
}: {
  /** Ein `Button`. */
  trigger: ReactElement;
  /** Wohin der Fokus geht, wenn ein Eintrag ihn woanders braucht. Sonst zurück zum Auslöser. */
  finalFocus?: ComponentProps<typeof BaseMenu.Popup>["finalFocus"];
  /** `MenuItem`, Löschen zuletzt. */
  children: ReactNode;
}) {
  return (
    <BaseMenu.Root>
      <BaseMenu.Trigger render={trigger} />
      <BaseMenu.Portal>
        <BaseMenu.Positioner {...POSITION} align="end">
          <BaseMenu.Popup
            finalFocus={finalFocus}
            className={`${POPUP} p-1 outline-none`}
          >
            {children}
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}

export function MenuItem({
  icon,
  danger = false,
  disabled,
  onClick,
  children,
}: {
  icon?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <BaseMenu.Item
      disabled={disabled}
      onClick={onClick}
      className={`flex min-h-target cursor-default items-center gap-2 rounded-mark px-3 font-medium -outline-offset-2 select-none data-disabled:text-ink-muted data-highlighted:not-data-disabled:bg-surface-hover ${danger ? "not-data-disabled:text-danger" : ""}`}
    >
      {icon}
      {children}
    </BaseMenu.Item>
  );
}
