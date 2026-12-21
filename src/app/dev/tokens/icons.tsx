import type { ReactNode } from "react";

function Icon({
  className = "size-icon",
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden
      className={`shrink-0 ${className}`}
    >
      {children}
    </svg>
  );
}

export const Plus = ({ className }: { className?: string }) => (
  <Icon className={className}>
    <path d="M10 3v14M3 10h14" />
  </Icon>
);

export const Close = () => (
  <Icon>
    <path d="m5 5 10 10M15 5 5 15" />
  </Icon>
);

export const ArrowUp = () => (
  <Icon>
    <path d="M10 17V4M4.5 9.5 10 4l5.5 5.5" />
  </Icon>
);
