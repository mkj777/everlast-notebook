import type { ReactNode } from "react";
import type { Format } from "./workspace";

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="size-icon shrink-0"
    >
      {children}
    </svg>
  );
}

export const Plus = () => (
  <Icon>
    <path d="M10 4v12M4 10h12" />
  </Icon>
);

export const Close = () => (
  <Icon>
    <path d="m5.5 5.5 9 9M14.5 5.5l-9 9" />
  </Icon>
);

export const ArrowUp = () => (
  <Icon>
    <path d="M10 16V4.5M5 9.5l5-5 5 5" />
  </Icon>
);

export const ChevronUp = () => (
  <Icon>
    <path d="m5 12 5-5 5 5" />
  </Icon>
);

export const ChevronDown = () => (
  <Icon>
    <path d="m5 8 5 5 5-5" />
  </Icon>
);

export const Trash = () => (
  <Icon>
    <path d="M4 6h12M8 6V4h4v2M5.5 6l.7 10h7.6l.7-10" />
  </Icon>
);

const BAND: Record<Format, string> = {
  PDF: "fill-file-pdf",
  DOCX: "fill-file-docx",
  MD: "fill-file-md",
  TXT: "fill-file-txt",
};

/** Ein Blatt mit farbigem Band. Das Format steht darauf, Farbe allein trägt nichts. */
export function FileIcon({
  format,
  className,
}: {
  format: Format;
  className: string;
}) {
  return (
    <svg
      viewBox="0 0 32 40"
      aria-hidden
      className={`shrink-0 fill-surface-hover stroke-line-strong ${className}`}
    >
      <path d="M4 1h16l9 9v26a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3Z" />
      <path d="M20 1v6a3 3 0 0 0 3 3h6" />
      <path d="M1 21h28v12H1Z" stroke="none" className={BAND[format]} />
      <text
        x="15"
        y="30.2"
        textAnchor="middle"
        fontSize="8.6"
        fontWeight="700"
        stroke="none"
        className="fill-on-fill"
      >
        {format}
      </text>
    </svg>
  );
}
