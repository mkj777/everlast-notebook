import { useEffect, useRef, useState } from "react";
import { IconButton } from "@/components/button";
import {
  AnswerProblem,
  Composer,
  countFiles,
  NoMatch,
  Question,
} from "@/components/chat";
import { CitedAnswer } from "@/components/cited-answer";
import { ConfirmDialog } from "@/components/dialog";
import { EmptyState } from "@/components/empty-state";
import { Trash } from "@/components/icons";
import { Mark } from "@/components/mark";
import { showToast } from "@/components/toast";
import { Waiting } from "@/components/waiting";
import { splitAtCitations } from "@/modules/conversation/domain/citations";
import type {
  Answer,
  AnswerError,
  Exchange,
} from "@/modules/conversation/domain/exchange";
import { MAX_QUESTION_LENGTH } from "@/modules/conversation/domain/question";
import type { OpenCitation } from "./document-panel";
import { displayName, isBusy, type FileEntry } from "./file-entry";
import { hasOverview, Overview } from "./overview";
import {
  isPending,
  useChat,
  type ChatEntry,
  type ChatRefusal,
} from "./use-chat";

export function ChatPanel({
  notebookId,
  initialExchanges,
  files,
  citation,
  onCitation,
}: {
  notebookId: string;
  initialExchanges: Exchange[];
  files: FileEntry[];
  /** Das offene Zitat. */
  citation: OpenCitation | undefined;
  onCitation: (citation: OpenCitation) => void;
}) {
  const { entries, busy, ask, retry, clear } = useChat(
    notebookId,
    initialExchanges,
  );
  const clearing = useClearing(clear);
  const ready = files.filter(({ state }) => state.status === "ready");
  const overview = hasOverview(files);
  const scroller = useRef<HTMLDivElement>(null);

  // Eine neue Frage und ihre Antwort rücken ins Bild. Eine lange Antwort beginnt oben mit ihrer Frage.
  const last = entries.at(-1);
  const progress = last && `${last.key} ${isPending(last)}`;
  useEffect(() => {
    const newest = scroller.current?.querySelector<HTMLElement>(
      "article:last-of-type",
    );
    if (newest) scroller.current?.scrollTo({ top: newest.offsetTop - 24 });
  }, [progress]);

  return (
    <>
      {(entries.length > 0 || overview) && (
        <div className="flex min-h-[3.75rem] items-center justify-end px-3 tiny:hidden">
          {entries.length > 0 && (
            <IconButton label="Verlauf leeren" onClick={clearing.ask}>
              <Trash />
            </IconButton>
          )}
        </div>
      )}
      <div
        ref={scroller}
        role="log"
        aria-label="Verlauf"
        tabIndex={0}
        className="relative flex flex-1 flex-col overflow-y-auto overscroll-contain px-4 pt-2 pb-6 -outline-offset-2 tablet:px-8 tablet:pb-8"
      >
        {overview && <Overview files={files} />}
        {entries.length === 0 && !overview && (
          <EmptyState
            icon={<Mark tone="quiet" className="size-16" />}
            title={
              ready.length > 0
                ? "Was möchtest du wissen?"
                : "Hier stellst du deine Fragen"
            }
          />
        )}
        {entries.length > 0 && (
          <div
            className={`mx-auto grid w-full max-w-reading grid-cols-1 gap-10 ${overview ? "mt-10" : ""}`}
          >
            {entries.map((entry) => (
              <article key={entry.key} className="grid grid-cols-1 gap-4">
                <Question>{entry.question}</Question>
                <Waiting
                  busy={isPending(entry)}
                  label={`Sucht in ${countFiles(ready.length)}`}
                >
                  <Outcome
                    entry={entry}
                    files={ready}
                    busy={busy}
                    onRetry={() => retry(entry)}
                    current={
                      citation?.exchange === entry.key
                        ? citation.number
                        : undefined
                    }
                    onCitation={onCitation}
                  />
                </Waiting>
              </article>
            ))}
          </div>
        )}
      </div>
      <Composer
        ready={ready.length}
        locked={
          ready.length > 0
            ? undefined
            : files.some(isBusy)
              ? "Gleich geht es los, deine Datei wird noch verarbeitet"
              : "Füge zuerst eine Datei hinzu"
        }
        busy={busy}
        maxLength={MAX_QUESTION_LENGTH}
        onAsk={ask}
      />
      <ConfirmDialog
        {...clearing.dialog}
        // Nach dem Leeren gibt es den Auslöser nicht mehr.
        finalFocus={() => (clearing.done() ? scroller.current : true)}
      />
    </>
  );
}

/** Fragt nach, leert den Verlauf und zeigt einen Fehler im Dialog. */
function useClearing(clear: () => Promise<void>) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const done = useRef(false);

  return {
    done: () => done.current,
    ask() {
      done.current = false;
      setError(undefined);
      setOpen(true);
    },
    dialog: {
      open,
      onOpenChange: setOpen,
      title: "Verlauf leeren?",
      description:
        "Alle Fragen und Antworten in diesem Notebook werden endgültig gelöscht. Deine Dateien bleiben.",
      action: "Verlauf leeren",
      busy,
      error,
      async onConfirm() {
        setBusy(true);
        setError(undefined);
        try {
          await clear();
          done.current = true;
          setOpen(false);
          showToast("Verlauf geleert");
        } catch (cause) {
          console.error("Verlauf leeren gescheitert", cause);
          setError(
            "Das hat nicht geklappt, der Verlauf ist noch da. Versuch es erneut.",
          );
        } finally {
          setBusy(false);
        }
      },
    },
  };
}

function Outcome({
  entry: { key, answer, refusal },
  files,
  busy,
  onRetry,
  current,
  onCitation,
}: {
  entry: ChatEntry;
  files: FileEntry[];
  busy: boolean;
  onRetry: () => void;
  current: number | undefined;
  onCitation: (citation: OpenCitation) => void;
}) {
  const problem = refusal ?? (answer?.kind === "error" && answer.error);
  if (problem)
    return (
      <AnswerProblem
        onRetry={problem === "not_found" ? undefined : onRetry}
        disabled={busy}
      >
        {PROBLEMS[problem]}
      </AnswerProblem>
    );
  if (answer?.kind === "no_match") return <NoMatch />;
  if (answer?.kind === "answer")
    return (
      <Cited
        answer={answer}
        files={files}
        current={current}
        onOpen={(number) =>
          onCitation({ exchange: key, number, citations: answer.citations })
        }
      />
    );
  return null;
}

function Cited({
  answer: { text, citations },
  files,
  current,
  onOpen,
}: {
  answer: Extract<Answer, { kind: "answer" }>;
  files: FileEntry[];
  current: number | undefined;
  onOpen: (number: number) => void;
}) {
  const passages = citations.map(({ sourceId, page, excerpt }, index) => {
    const file = files.find(({ id }) => id === sourceId);
    const number = index + 1;
    const passage = file && {
      source: { name: displayName(file), page },
      onOpen: () => onOpen(number),
    };
    return [number, { quote: excerpt, ...passage }] as const;
  });
  return (
    <CitedAnswer
      parts={splitAtCitations(text, citations)}
      passages={Object.fromEntries(passages)}
      current={current}
    />
  );
}

const QUOTA =
  "Das KI-Kontingent ist gerade aufgebraucht. Versuch es in einer Minute erneut.";

const PROBLEMS: Record<AnswerError | ChatRefusal, string> = {
  limit: QUOTA,
  app_limit: QUOTA,
  user_limit:
    "Du hast gerade viele Fragen gestellt. Versuch es in einer Minute erneut.",
  overloaded: "Die KI ist gerade überlastet. Versuch es gleich erneut.",
  unavailable:
    "Die KI ist gerade nicht verfügbar. Das liegt nicht an dir. Versuch es später noch einmal.",
  timeout: "Die Antwort hat zu lange gedauert. Versuch es erneut.",
  failed: "Das hat nicht geklappt. Versuch es erneut.",
  interrupted: "Die Antwort wurde abgebrochen. Versuch es erneut.",
  busy: "In diesem Notebook läuft noch eine andere Frage. Versuch es gleich erneut.",
  no_sources: "Keine Datei ist bereit. Füge eine hinzu und versuch es erneut.",
  not_found: "Dieses Notebook gibt es nicht mehr. Öffne ein anderes.",
  not_sent:
    "Der Server ist nicht zu erreichen. Prüfe deine Verbindung und versuch es erneut.",
  empty: "Die Frage ist leer.",
  too_long: `Die Frage ist zu lang. Erlaubt sind ${MAX_QUESTION_LENGTH} Zeichen.`,
};
