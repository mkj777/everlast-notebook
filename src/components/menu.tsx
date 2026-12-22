"use client";

import { Menu as BaseMenu } from "@base-ui/react/menu";
import type { ReactElement, ReactNode } from "react";
import { POPUP, POSITION } from "./popup";

export function Menu({
  trigger,
  children,
}: {
  /** Ein `Button`. */
  trigger: ReactElement;
  /** `MenuItem`, Löschen zuletzt. */
  children: ReactNode;
}) {
  return (
    <BaseMenu.Root>
      <BaseMenu.Trigger render={trigger} />
      <BaseMenu.Portal>
        <BaseMenu.Positioner {...POSITION} align="end">
          <BaseMenu.Popup className={`${POPUP} p-1 outline-none`}>
            {children}
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}

export function MenuItem({
  danger = false,
  disabled,
  onClick,
  children,
}: {
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <BaseMenu.Item
      disabled={disabled}
      onClick={onClick}
      className={`flex min-h-target cursor-default items-center rounded-mark px-3 font-medium -outline-offset-2 select-none data-disabled:text-ink-muted data-highlighted:not-data-disabled:bg-surface-hover ${danger ? "not-data-disabled:text-danger" : ""}`}
    >
      {children}
    </BaseMenu.Item>
  );
}
