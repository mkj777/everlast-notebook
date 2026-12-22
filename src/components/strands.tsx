import { ARRIVAL, OPPOSITE } from "./mark-path";

/** Als `style`: Eine Klasse verliert gegen `animate-*` mit Variante, das den Versatz auf 0 setzt. */
const after = (delay: string) => ({
  animationDelay: `calc(${delay} - var(--elapsed, 0ms))`,
});

/**
 * Das Zeichen mit Anlauf, für die beiden Bewegungen über den ganzen Bildschirm: Im Auftakt
 * laufen die Linien ein, beim Abmelden laufen sie hinaus. `--elapsed` überspringt, was die
 * Seite davor schon gezeigt hat.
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
        d={ARRIVAL}
        style={after("0ms")}
        className={`stroke-(--mark-question,var(--color-ink)) ${line}`}
      />
      <path
        d={ARRIVAL}
        transform={OPPOSITE}
        style={after("100ms")}
        className={`stroke-(--mark-source,var(--color-accent)) ${line}`}
      />
    </svg>
  );
}
