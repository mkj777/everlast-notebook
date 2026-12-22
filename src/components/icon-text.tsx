import type { ComponentType, ReactNode } from "react";

/** Symbol und Text in einer Zeile. Bricht der Text um, bleibt das Symbol an der ersten Zeile. */
export function IconText({
  icon: Icon,
  small = false,
  children,
}: {
  icon: ComponentType<{ className?: string }>;
  /** Neben `text-caption`. */
  small?: boolean;
  children: ReactNode;
}) {
  return (
    <span className={`flex ${small ? "gap-1" : "gap-2"}`}>
      <Icon className={`h-[1lh] ${small ? "w-4" : "w-icon"}`} />
      <span className="min-w-0 wrap-anywhere">{children}</span>
    </span>
  );
}
