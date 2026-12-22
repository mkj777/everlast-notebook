import { useEffect, useRef } from "react";
import { Composer, countFiles, NoMatch, Question } from "@/components/chat";
import { CitedAnswer, type Passage } from "@/components/cited-answer";
import { ChatSkeleton } from "@/components/skeleton";
import { Waiting } from "@/components/waiting";
import { CITATIONS, type Exchange, type Workspace } from "./workspace";

export function Chat({
  workspace,
  loading,
  onCite,
}: {
  workspace: Workspace;
  loading: boolean;
  onCite: (number: number) => void;
}) {
  const { exchanges, ask } = workspace;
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
        className="flex-1 overflow-y-auto px-4 py-6 -outline-offset-2 tablet:px-8 tablet:pt-10 tablet:pb-8"
      >
        {loading ? (
          <ChatSkeleton />
        ) : (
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
        )}
      </div>
      <Composer maxLength={1000} onAsk={ask} />
    </>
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
  return (
    <Waiting
      busy={answer === "busy"}
      label={`Sucht in ${countFiles(workspace.ready)}`}
    >
      {answer === "none" && <NoMatch />}
      {typeof answer !== "string" && (
        <Cited answer={answer} workspace={workspace} onCite={onCite} />
      )}
    </Waiting>
  );
}

function Cited({
  answer,
  workspace: { citation, files },
  onCite,
}: {
  answer: (string | number)[];
  workspace: Workspace;
  onCite: (number: number) => void;
}) {
  const passages = Object.entries(CITATIONS).map(
    ([number, { file, page, text }]) => {
      const source = files.find(({ id }) => id === file);
      const passage: Passage = source
        ? {
            quote: text,
            source: { name: source.name, page },
            onOpen: () => onCite(Number(number)),
          }
        : { quote: text };
      return [number, passage] as const;
    },
  );
  return (
    <CitedAnswer
      parts={answer}
      passages={Object.fromEntries(passages)}
      current={citation}
    />
  );
}
