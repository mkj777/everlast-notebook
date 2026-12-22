"use client";

import { useActionState, useSyncExternalStore, ViewTransition } from "react";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/button";
import { TextField } from "@/components/field";
import { IconText } from "@/components/icon-text";
import { TriangleAlert } from "@/components/icons";
import { Mark } from "@/components/mark";
import type { LoginState } from "./actions";

/**
 * Überschrift und Ränder sitzen wie auf der Landingpage, das Zeichen steht an der Stelle ihres Bildes. Es zeigt
 * den Zustand des Formulars: Beim Anmelden suchen sich die Linien, bei einem Fehler finden sie nicht zusammen.
 * Klappt es, wandert das Zeichen in die Kopfzeile der Startseite.
 */
export function LoginForm({
  action: submit,
}: {
  action: (previous: LoginState, form: FormData) => Promise<LoginState>;
}) {
  const [state, action, pending] = useActionState(submit, null);
  const message = pending ? undefined : state?.message;
  const loaded = useLoadedDirectly();

  return (
    <div className="relative flex min-h-dvh flex-col overflow-clip p-safe">
      <AppHeader back="Zurück zur Startseite">
        <span className="text-label font-medium">everlast-notebook</span>
      </AppHeader>
      <main className="flex flex-1 flex-col gap-8 px-2 pt-10 tablet:px-16 tablet:pt-16 tablet:landscape:flex-row tablet:landscape:gap-24">
        <div className="grid w-full max-w-dialog shrink-0 grid-cols-1 content-start gap-8 tablet:gap-10 tablet:landscape:max-w-popover">
          <h1 className="text-display tablet:text-[4rem] tablet:leading-[1.05]">
            Anmelden
          </h1>
          <form action={action} className="grid grid-cols-1 gap-6">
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
            <Button
              type="submit"
              variant="primary"
              busy={pending}
              className="mt-2"
            >
              Anmelden
            </Button>
            {/* Der Platz ist immer da, damit das Zeichen beim Fehler nicht wegrutscht. */}
            <p
              role="alert"
              className="-mt-2 min-h-[2lh] text-label text-danger"
            >
              {message && (
                <span className="block animate-appear">
                  <IconText icon={TriangleAlert}>{message}</IconText>
                </span>
              )}
            </p>
          </form>
        </div>
        <div className="@container-size relative flex-1">
          <ViewTransition name="mark" share="mark-grow" default="none">
            <Mark
              landing
              draw={loaded}
              state={pending ? "busy" : message ? "apart" : "still"}
              className={`absolute size-(--size) ${BELOW} ${BESIDE}`}
            />
          </ViewTransition>
        </div>
      </main>
    </div>
  );
}

/*
 * Der Rand des Fensters schneidet das Zeichen unten an. In seiner Box von 32 × 32 beginnen die Linien bei 3 von
 * links und 3,5 von oben und sind 26 breit. Die Rechnungen richten also die Linien aus, nicht die Box.
 */

/** Unter dem Formular: so breit wie der Inhalt. Auf hohen Handys rückt es nach unten, damit es angeschnitten bleibt. */
const BELOW =
  "[--size:calc(100cqw*32/26)] left-[calc(var(--size)*-3/32)] top-[calc(max(0px,100cqh-var(--size)*0.66)-var(--size)*3.5/32)]";

/**
 * Neben dem Formular: oben auf der Höhe der Überschrift, rechts am Rand des Inhalts. Ist es dafür zu breit,
 * schneidet es der rechte Rand an, statt dass es ins Formular ragt.
 */
const BESIDE =
  "tablet:landscape:[--size:138cqh] tablet:landscape:left-[calc(max(0px,100cqw-var(--size)*26/32)-var(--size)*3/32)] tablet:landscape:top-[calc(0.75rem-var(--size)*3.5/32)]";

const never = () => () => {};

/**
 * Falsch, wenn man von der Landingpage kommt. Dann wächst das Zeichen schon aus der Kopfzeile herein und soll
 * sich nicht zusätzlich zeichnen.
 */
function useLoadedDirectly() {
  return useSyncExternalStore(
    never,
    () => false,
    () => true,
  );
}
