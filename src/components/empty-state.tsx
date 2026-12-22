import type { ReactNode } from "react";

/** Füllt einen Bereich, in dem es nichts zu zeigen gibt: Symbol, ein Satz, was man tun kann. */
export function EmptyState({
  icon,
  title,
  heading: Heading = "h2",
  children,
  action,
}: {
  icon: ReactNode;
  title: string;
  /** Ebene der Überschrift, passend zur Seite. */
  heading?: "h1" | "h2" | "h3";
  /** Was der Titel nicht sagt. */
  children?: ReactNode;
  /** Höchstens ein `Button`. */
  action?: ReactNode;
}) {
  return (
    <div className="grid flex-1 place-content-center justify-items-center gap-2 p-6 text-center text-balance">
      <div className="mb-4 flex gap-2">{icon}</div>
      <Heading className="text-title">{title}</Heading>
      {children && <p className="text-label text-ink-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
