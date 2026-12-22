/** Eine Stelle, auf die sich eine Antwort stützt. */
export type Passage = {
  /** Der belegende Satz. */
  quote: string;
  /** Datei und Seite. Fehlt sie, ist die Datei entfernt. */
  source?: { name: string; page?: number };
  /** Fehlt sie, lässt sich die Stelle nicht öffnen. Marke und Beleg sind dann nur Text. */
  onOpen?: () => void;
};

/** Antwort mit Marken, darunter ein Beleg pro Stelle: Man prüft sie, ohne das Dokument zu öffnen. */
export function CitedAnswer({
  parts,
  passages,
  current,
}: {
  /** Text und Ziffern von Zitaten im Wechsel. */
  parts: (string | number)[];
  passages: Record<number, Passage>;
  /** Ziffer der offenen Stelle. */
  current?: number;
}) {
  const numbers = [
    ...new Set(parts.filter((part) => typeof part === "number")),
  ].sort((a, b) => a - b);
  return (
    <>
      {/* Nur Text, nie HTML oder Markdown: Er kommt vom Modell und kann aus einer fremden Datei stammen. */}
      <p className="text-pretty whitespace-pre-wrap wrap-anywhere">
        {withMarks(parts).map(({ text, marks }, index) => {
          if (marks.length === 0) return text;
          // Das letzte Wort hält die Marken fest, damit sie nie allein in die nächste Zeile rutschen.
          const cut = text.search(/\S*$/);
          return (
            <span key={index}>
              {text.slice(0, cut)}
              <span className="whitespace-nowrap">
                {text.slice(cut)}
                {marks.map((number) => (
                  <Mark
                    key={number}
                    number={number}
                    passage={passages[number]}
                    current={number === current}
                  />
                ))}
              </span>
            </span>
          );
        })}
      </p>
      <ul aria-label="Belege" className="grid grid-cols-1 gap-2">
        {numbers.map((number) => (
          <Reference
            key={number}
            number={number}
            passage={passages[number]}
            current={number === current}
          />
        ))}
      </ul>
    </>
  );
}

/** Jedes Stück Text mit den Marken, die direkt darauf folgen. */
function withMarks(parts: (string | number)[]) {
  const groups: { text: string; marks: number[] }[] = [];
  for (const part of parts) {
    if (typeof part === "string") groups.push({ text: part, marks: [] });
    else if (groups.length === 0) groups.push({ text: "", marks: [part] });
    else groups.at(-1)!.marks.push(part);
  }
  return groups;
}

const MARK =
  "ml-1 min-w-6 rounded-mark border border-transparent bg-citation-soft px-1 text-caption font-medium text-citation tabular-nums";

function Mark({
  number,
  passage,
  current,
}: {
  number: number;
  passage?: Passage;
  current: boolean;
}) {
  if (!passage?.onOpen)
    return (
      <span className={`${MARK} inline-block text-center`}>
        <span className="sr-only">Zitat </span>
        {number}
      </span>
    );
  return (
    <button
      type="button"
      aria-label={`Zitat ${number}${passage.source ? `, ${passage.source.name}` : ""}`}
      aria-current={current}
      onClick={passage.onOpen}
      className={`${MARK} relative transition-colors after:absolute after:top-1/2 after:left-1/2 after:size-target after:-translate-1/2 hover:bg-citation hover:text-on-fill aria-[current=true]:bg-citation aria-[current=true]:text-on-fill`}
    >
      {number}
    </button>
  );
}

const REFERENCE =
  "flex w-full gap-3 rounded-control border border-line px-3 py-3 text-left";

function Reference({
  number,
  passage,
  current,
}: {
  number: number;
  passage?: Passage;
  current: boolean;
}) {
  const source = passage?.source;
  const content = (
    <>
      <span className="text-label font-medium text-citation tabular-nums">
        {number}
      </span>
      <span className="grid min-w-0 gap-1">
        <q className="truncate text-label">{passage?.quote}</q>
        <span className="text-caption wrap-anywhere text-ink-muted">
          {source ? source.name : "Datei entfernt"}
          {source?.page && `, Seite ${source.page}`}
        </span>
      </span>
    </>
  );
  return (
    <li>
      {passage?.onOpen ? (
        <button
          type="button"
          aria-current={current}
          onClick={passage.onOpen}
          className={`${REFERENCE} -outline-offset-2 transition-colors hover:bg-surface-raised aria-[current=true]:border-citation`}
        >
          {content}
        </button>
      ) : (
        <div className={REFERENCE}>{content}</div>
      )}
    </li>
  );
}
