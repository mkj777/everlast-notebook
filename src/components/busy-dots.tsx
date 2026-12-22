const DELAYS = ["0ms", "150ms", "300ms"];

/** Drei Punkte, die atmen: Die App arbeitet. Was sie tut, steht als Text daneben. */
export function BusyDots({ small = false }: { small?: boolean }) {
  return (
    <span aria-hidden className={`flex ${small ? "gap-mark" : "gap-1"}`}>
      {DELAYS.map((delay) => (
        <span
          key={delay}
          className={`animate-busy rounded-panel border border-transparent ${small ? "size-1 bg-current" : "size-2 bg-busy"}`}
          style={{ animationDelay: delay }}
        />
      ))}
    </span>
  );
}
