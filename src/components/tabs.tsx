"use client";

import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import type { ReactNode } from "react";

/** Hält Leiste und Bereiche zusammen. `value` nennt den gewählten Tab. */
export const Tabs = BaseTabs.Root;

export function TabList({
  label,
  className = "",
  children,
}: {
  /** Name der Leiste für Screenreader. */
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <BaseTabs.List
      activateOnFocus
      aria-label={label}
      className={`grid auto-cols-fr grid-flow-col gap-1 rounded-panel bg-surface p-1 ${className}`}
    >
      {children}
    </BaseTabs.List>
  );
}

export function Tab({
  value,
  icon,
  children,
}: {
  value: string;
  icon?: ReactNode;
  children: string;
}) {
  return (
    <BaseTabs.Tab
      value={value}
      className="flex min-h-target items-center justify-center gap-2 rounded-control px-4 text-label font-medium text-ink-muted transition-colors select-none hover:text-ink data-active:bg-surface-raised data-active:text-ink forced-colors:data-active:underline"
    >
      {icon}
      {children}
    </BaseTabs.Tab>
  );
}

type PanelProps = { value: string; className?: string; children: ReactNode };

export function TabPanel(props: PanelProps) {
  return <BaseTabs.Panel {...props} />;
}

/**
 * Ein Bereich, der nur auf dem Handy hinter einem Tab liegt. Ab `tablet` stehen mehrere
 * davon nebeneinander, deshalb entscheidet `className` über die Sichtbarkeit und nicht
 * Base UI. Unsichtbar heißt hier immer `hidden` (display: none), das nimmt den Bereich
 * auch aus der Tab-Reihenfolge.
 */
export function TabArea({
  label,
  children,
  ...props
}: PanelProps & { label: string }) {
  return (
    <BaseTabs.Panel
      {...props}
      keepMounted
      render={(panel) => (
        <section
          {...panel}
          // Der Tab, der sonst den Namen gibt, fehlt ab `tablet`.
          aria-labelledby={undefined}
          aria-label={label}
          hidden={undefined}
          inert={undefined}
          tabIndex={undefined}
        >
          {children}
        </section>
      )}
    />
  );
}
