"use client";

import { Field } from "@base-ui/react/field";
import { Input } from "@base-ui/react/input";
import type { ComponentProps, ReactNode } from "react";
import { IconText } from "./icon-text";
import { TriangleAlert } from "./icons";

const CONTROL =
  "min-h-target w-full min-w-0 rounded-control border border-line-strong bg-surface-raised px-4 py-2 text-body transition-colors placeholder:text-ink-muted not-data-invalid:focus:border-accent disabled:bg-surface-hover disabled:text-ink-muted data-invalid:border-danger";

type FieldProps = {
  label: string;
  /** Nur für Screenreader, wenn die Umgebung schon zeigt, worum es geht. */
  hideLabel?: boolean;
  /** Was los ist und was hilft. Färbt den Rahmen und steht unter dem Feld. */
  error?: string;
  /** Der Fehler steht woanders, zum Beispiel unter dem Formular. Färbt nur den Rahmen. */
  invalid?: boolean;
  /** Was man vor dem Ausfüllen wissen muss, oder warum das Feld gesperrt ist. */
  hint?: string;
};

function Frame({
  label,
  hideLabel = false,
  error,
  invalid = Boolean(error),
  hint,
  disabled,
  children,
}: FieldProps & { disabled?: boolean; children: ReactNode }) {
  return (
    <Field.Root
      invalid={invalid}
      disabled={disabled}
      className="grid grid-cols-1 content-start gap-2"
    >
      <Field.Label
        className={
          hideLabel ? "sr-only" : "justify-self-start text-label font-medium"
        }
      >
        {label}
      </Field.Label>
      {children}
      {hint && (
        <Field.Description className="text-label text-ink-muted">
          {hint}
        </Field.Description>
      )}
      <Field.Error
        match={Boolean(error)}
        role="alert"
        className="text-label text-danger"
      >
        <IconText icon={TriangleAlert}>{error}</IconText>
      </Field.Error>
    </Field.Root>
  );
}

export function TextField({
  label,
  hideLabel,
  error,
  invalid,
  hint,
  disabled,
  ...props
}: Omit<ComponentProps<"input">, "className"> & FieldProps) {
  return (
    <Frame
      label={label}
      hideLabel={hideLabel}
      error={error}
      invalid={invalid}
      hint={hint}
      disabled={disabled}
    >
      <Input {...props} className={CONTROL} />
    </Frame>
  );
}

/** Wächst mit dem Text, `rows` ist die Mindesthöhe. */
export function TextArea({
  label,
  hideLabel,
  error,
  invalid,
  hint,
  disabled,
  rows = 3,
  ...props
}: Omit<ComponentProps<"textarea">, "className"> & FieldProps) {
  return (
    <Frame
      label={label}
      hideLabel={hideLabel}
      error={error}
      invalid={invalid}
      hint={hint}
      disabled={disabled}
    >
      <Field.Control
        render={<textarea {...props} rows={rows} />}
        className={`${CONTROL} field-sizing-content resize-none`}
        style={{ minHeight: `calc(${rows}lh + var(--spacing-4))` }}
      />
    </Frame>
  );
}

/**
 * Das Eingabefeld im Chat. Einzeilig, bis der Text mehr braucht. Den Fokus zeigt der
 * Rahmen, der auch Angaben und Sendeknopf umschließt. Enter und Senden gehören dem Chat.
 */
export function ChatField({
  children,
  ...props
}: Omit<ComponentProps<"textarea">, "className" | "aria-label"> & {
  "aria-label": string;
  /** Rechts im Feld: Angaben und Sendeknopf. */
  children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 rounded-panel border border-line-strong bg-surface-raised p-1 pl-4 transition-colors focus-within:border-accent">
      <textarea
        rows={1}
        {...props}
        className="field-sizing-content max-h-24 min-h-target min-w-0 flex-1 resize-none py-2 outline-none placeholder:text-ink-muted"
      />
      {children}
    </div>
  );
}
