"use client";

import { useState } from "react";
import { Button, IconButton } from "./button";
import { ChatField } from "./field";
import { IconText } from "./icon-text";
import { ArrowUp, RotateCw, SearchX, TriangleAlert } from "./icons";

export function Question({ children }: { children: string }) {
  return (
    <h2 className="ml-8 justify-self-end rounded-panel border border-transparent bg-accent-soft px-4 py-2 text-pretty whitespace-pre-wrap wrap-anywhere">
      {children}
    </h2>
  );
}

/** Kein Fehler, deshalb nicht rot. */
export function NoMatch() {
  return (
    <p className="text-pretty text-ink-muted">
      <IconText icon={SearchX}>
        Dazu steht nichts in deinen Dateien. Frag anders oder füge eine passende
        Datei hinzu.
      </IconText>
    </p>
  );
}

/** Steht an der Stelle der Antwort. */
export function AnswerProblem({
  children,
  onRetry,
  disabled,
}: {
  /** Was los ist und was hilft. */
  children: string;
  /** Nur, wenn ein neuer Versuch helfen kann. */
  onRetry?: () => void;
  disabled?: boolean;
}) {
  return (
    <div role="alert" className="grid justify-items-start gap-4">
      <p className="text-pretty text-danger">
        <IconText icon={TriangleAlert}>{children}</IconText>
      </p>
      {onRetry && (
        <Button
          variant="outline"
          icon={<RotateCw />}
          disabled={disabled}
          onClick={onRetry}
        >
          Erneut versuchen
        </Button>
      )}
    </div>
  );
}

export const countFiles = (count: number) =>
  `${count} ${count === 1 ? "Datei" : "Dateien"}`;

/** Das Eingabefeld unter dem Verlauf. Enter sendet, Umschalt und Enter macht eine neue Zeile. */
export function Composer({
  locked,
  busy = false,
  maxLength,
  onAsk,
}: {
  /** Warum man gerade nichts fragen kann. Steht im Feld. */
  locked?: string;
  /** Eine Antwort läuft. Schreiben geht schon, senden noch nicht. */
  busy?: boolean;
  maxLength: number;
  onAsk: (question: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const question = draft.trim();
  const tooLong = question.length > maxLength;
  const canSend = Boolean(question) && !tooLong && !busy && !locked;

  return (
    <form
      className="px-3 pb-3 tablet:px-8 tablet:pb-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (!canSend) return;
        onAsk(question);
        setDraft("");
        const field = event.currentTarget.querySelector("textarea");
        // Am Handy geht die Tastatur zu, sonst verdeckt sie die Antwort.
        if (matchMedia("(pointer: coarse)").matches) field?.blur();
        // Der Knopf ist jetzt gesperrt und verlöre den Fokus.
        else field?.focus();
      }}
    >
      <div className="mx-auto max-w-reading">
        <ChatField
          aria-label="Frage"
          enterKeyHint="send"
          placeholder={locked ?? "Frag etwas zu deinen Dateien"}
          disabled={Boolean(locked)}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey) return;
            if (event.nativeEvent.isComposing) return;
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }}
        >
          {tooLong && (
            <span role="status" className="text-caption text-danger">
              {question.length} von höchstens {maxLength} Zeichen
            </span>
          )}
          {/* Grün wird der Knopf erst, wenn es etwas zu senden gibt. */}
          <IconButton
            type="submit"
            label="Frage senden"
            variant="primary"
            disabled={!canSend}
            className="self-end"
          >
            <ArrowUp />
          </IconButton>
        </ChatField>
      </div>
    </form>
  );
}
