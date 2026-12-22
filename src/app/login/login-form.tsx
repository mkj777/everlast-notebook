"use client";

import { useActionState, ViewTransition } from "react";
import { Button } from "@/components/button";
import { TextField } from "@/components/field";
import { IconText } from "@/components/icon-text";
import { TriangleAlert } from "@/components/icons";
import { Mark } from "@/components/mark";
import type { LoginState } from "./actions";

/**
 * Zwei Bereiche wie in der App. Das große Zeichen zeigt den Zustand des Formulars: Beim
 * Anmelden suchen sich die Linien, bei einem Fehler finden sie nicht zusammen. Klappt es,
 * wandert das Zeichen in die Kopfzeile der Startseite.
 */
export function LoginForm({
  action: submit,
}: {
  action: (previous: LoginState, form: FormData) => Promise<LoginState>;
}) {
  const [state, action, pending] = useActionState(submit, null);
  const message = pending ? undefined : state?.message;

  return (
    <div className="grid min-h-dvh grid-cols-1 grid-rows-[minmax(8rem,1fr)_auto] gap-2 p-safe tablet:grid-cols-2 tablet:grid-rows-1">
      <div className="relative grid place-items-center overflow-hidden rounded-panel bg-surface">
        <ViewTransition name="mark" share="mark" default="none">
          <Mark
            landing
            draw
            state={pending ? "busy" : message ? "apart" : "still"}
            tone={pending ? "duo" : "quiet"}
            className="size-24 tablet:size-[min(60%,60dvh)]"
          />
        </ViewTransition>
        <p className="absolute bottom-4 left-4 text-label font-medium text-ink-muted tablet:bottom-6 tablet:left-6">
          everlast-notebook
        </p>
      </div>
      <main className="grid content-center rounded-panel bg-surface px-4 py-8 tablet:p-8">
        <form
          action={action}
          className="mx-auto grid w-full max-w-popover grid-cols-1 gap-6"
        >
          <h1 className="mb-2 text-display">Anmelden</h1>
          <TextField
            label="E-Mail"
            name="email"
            type="email"
            autoComplete="username"
            required
            defaultValue={state?.email}
            invalid={Boolean(message)}
          />
          <TextField
            label="Passwort"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            invalid={Boolean(message)}
          />
          {/* Der Platz ist immer da, damit der Button beim Fehler nicht wegrutscht. */}
          <p role="alert" className="-my-2 min-h-[2lh] text-label text-danger">
            {message && (
              <span className="block animate-appear">
                <IconText icon={TriangleAlert}>{message}</IconText>
              </span>
            )}
          </p>
          <Button type="submit" variant="primary" busy={pending}>
            Anmelden
          </Button>
        </form>
      </main>
    </div>
  );
}
