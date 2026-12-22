import { OPPOSITE, STRAND } from "./mark";

/** Der Anlauf: von außerhalb des Bildschirms in einem Bogen zum äußeren Ende der Linie. */
const RUN_UP = "M-150 -14C-92 -14 -84 52 -30 52C-6 52 4.5 45 4.5 27";
const PATH = RUN_UP + STRAND.slice(STRAND.indexOf("C"));

/**
 * Das Zeichen mit Anlauf, für die beiden Bewegungen über den ganzen Bildschirm: Im Auftakt
 * laufen die Linien ein, beim Abmelden laufen sie hinaus.
 */
export function Strands({ motion }: { motion: string }) {
  const line = `transition-[stroke] duration-flow ease-flow ${motion}`;
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      strokeWidth="3"
      strokeLinecap="round"
      strokeDasharray="120 999"
      strokeDashoffset="-190.6"
      aria-hidden
      className="size-full overflow-visible"
    >
      <path
        d={PATH}
        className={`stroke-(--mark-question,var(--color-ink)) ${line}`}
      />
      <path
        d={PATH}
        transform={OPPOSITE}
        className={`stroke-(--mark-source,var(--color-accent)) ${line} [animation-delay:100ms]`}
      />
    </svg>
  );
}
