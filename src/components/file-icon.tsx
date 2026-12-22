export type Format = "PDF" | "DOCX" | "MD" | "TXT";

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
