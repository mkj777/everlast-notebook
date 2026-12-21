import { useEffect, useRef, useState } from "react";
import { ArrowUp } from "./icons";
import { CITATIONS, type Exchange, type Workspace } from "./workspace";

export function Chat({
  workspace,
  onCite,
}: {
  workspace: Workspace;
  onCite: (number: number) => void;
}) {
  const { exchanges, ready, ask } = workspace;
  const scroller = useRef<HTMLDivElement>(null);
  const seen = useRef(exchanges);

  // Nach einer neuen Frage oder Antwort ans Ende, beim ersten Laden nicht.
  useEffect(() => {
    if (seen.current === exchanges) return;
    seen.current = exchanges;
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [exchanges]);

  return (
    <>
      <div
        ref={scroller}
        role="log"
        aria-label="Verlauf"
        tabIndex={0}
        className="flex-1 overflow-y-auto px-4 py-6 -outline-offset-2 tablet:p-8"
      >
        <div className="mx-auto grid max-w-reading gap-10">
          {exchanges.map((exchange, index) => (
            <article key={index} className="grid grid-cols-1 gap-4">
              <Question>{exchange.question}</Question>
              <Answer
                answer={exchange.answer}
                workspace={workspace}
                onCite={onCite}
              />
            </article>
          ))}
        </div>
      </div>
      <Composer ready={ready} onAsk={ask} />
    </>
  );
}

export function Question({ children }: { children: string }) {
  return (
    <h2 className="ml-8 justify-self-end rounded-panel border border-transparent bg-accent-soft px-4 py-2 text-pretty">
      {children}
    </h2>
  );
}

function Answer({
  answer,
  workspace,
  onCite,
}: {
  answer: Exchange["answer"];
  workspace: Workspace;
  onCite: (number: number) => void;
}) {
  if (answer === "busy") return <Searching files={workspace.ready} />;
  if (answer === "none") return <NoMatch />;

  const numbers = answer.filter((part) => typeof part === "number");
  return (
    <>
      <p className="text-pretty">
        {answer.map((part, index) => {
          if (typeof part === "number") return null;
          const number = answer[index + 1];
          if (typeof number !== "number") return part;

          // Das letzte Wort hält die Marke fest, damit sie nie allein in die nächste Zeile rutscht.
          const cut = part.lastIndexOf(" ") + 1;
          return (
            <span key={number}>
              {part.slice(0, cut)}
              <span className="whitespace-nowrap">
                {part.slice(cut)}
                <Mark
                  number={number}
                  workspace={workspace}
                  onClick={() => onCite(number)}
                />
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
            workspace={workspace}
            onClick={() => onCite(number)}
          />
        ))}
      </ul>
    </>
  );
}

function Mark({
  number,
  workspace: { citation, files },
  onClick,
}: {
  number: number;
  workspace: Workspace;
  onClick: () => void;
}) {
  const source = files.find(({ id }) => id === CITATIONS[number]?.file);
  return (
    <button
      type="button"
      aria-label={`Zitat ${number}${source ? `, ${source.name}` : ""}`}
      aria-current={number === citation}
      disabled={!source}
      onClick={onClick}
      className="relative mx-1 min-w-6 rounded-mark border border-transparent bg-citation-soft px-1 text-caption font-medium text-citation tabular-nums transition-colors after:absolute after:top-1/2 after:left-1/2 after:size-target after:-translate-1/2 enabled:hover:bg-citation enabled:hover:text-on-fill aria-[current=true]:bg-citation aria-[current=true]:text-on-fill"
    >
      {number}
    </button>
  );
}

/** Der Beleg steht unter der Antwort: Man prüft sie, ohne das Dokument zu öffnen. */
function Reference({
  number,
  workspace: { citation, files },
  onClick,
}: {
  number: number;
  workspace: Workspace;
  onClick: () => void;
}) {
  const { file, page, text } = CITATIONS[number] ?? {};
  const source = files.find(({ id }) => id === file);
  return (
    <li>
      <button
        type="button"
        aria-current={number === citation}
        disabled={!source}
        onClick={onClick}
        className="flex w-full gap-3 rounded-control border border-line px-3 py-3 text-left -outline-offset-2 transition-colors enabled:hover:bg-surface-raised aria-[current=true]:border-citation"
      >
        <span className="text-label font-medium text-citation tabular-nums">
          {number}
        </span>
        <span className="grid min-w-0 gap-1">
          <q className="truncate text-label">{text}</q>
          <span className="text-caption text-ink-muted">
            {source ? source.name : "Datei entfernt"}
            {source && page && `, Seite ${page}`}
          </span>
        </span>
      </button>
    </li>
  );
}

export function Searching({ files }: { files: number }) {
  return (
    <p role="status" className="flex items-center gap-3 text-ink-muted">
      <span aria-hidden className="flex gap-1">
        {["0ms", "150ms", "300ms"].map((delay) => (
          <span
            key={delay}
            className="size-2 animate-busy rounded-panel border border-transparent bg-busy"
            style={{ animationDelay: delay }}
          />
        ))}
      </span>
      Sucht in {files} Dateien
    </p>
  );
}

export function NoMatch() {
  return (
    <p className="text-pretty text-ink-muted">
      Dazu steht nichts in deinen Dateien. Frag anders oder füge eine passende
      Datei hinzu.
    </p>
  );
}

function Composer({
  ready,
  onAsk,
}: {
  ready: number;
  onAsk: (question: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const question = draft.trim();

  return (
    <form
      className="px-3 pb-3 tablet:px-8 tablet:pb-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (!question) return;
        onAsk(question);
        setDraft("");
      }}
    >
      <div className="mx-auto flex max-w-reading items-center gap-3 rounded-panel border border-line-strong bg-surface-raised p-1 pl-4 transition-colors focus-within:border-accent">
        <textarea
          rows={1}
          aria-label="Frage"
          placeholder="Frag etwas zu deinen Dateien"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey) return;
            if (event.nativeEvent.isComposing) return;
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }}
          className="field-sizing-content max-h-24 min-w-0 flex-1 resize-none py-2 outline-none placeholder:text-ink-muted"
        />
        <span className="hidden text-caption whitespace-nowrap text-ink-muted tablet:block">
          {ready} Dateien
        </span>
        {/* Grün wird der Knopf erst, wenn es etwas zu senden gibt. */}
        <button
          type="submit"
          aria-label="Frage senden"
          disabled={!question}
          className="grid size-target shrink-0 place-items-center self-end rounded-control border border-transparent bg-accent text-on-fill transition-colors hover:bg-accent-hover disabled:bg-surface-hover disabled:text-ink-muted"
        >
          <ArrowUp />
        </button>
      </div>
    </form>
  );
}
