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
        <div className="@container-size flex flex-1 flex-col justify-end">
          <div className={`relative ${SIZE} ${VISIBLE}`}>
            <ViewTransition name="mark" share="mark-grow" default="none">
              <Mark
                landing
                draw={loaded}
                state={pending ? "busy" : message ? "apart" : "still"}
                className={`absolute size-(--size) ${PLACE}`}
              />
            </ViewTransition>
          </div>
        </div>
      </main>
    </div>
  );
}

/*
 * Der Rand des Fensters schneidet das Zeichen unten an. In seiner Box von 32 × 32 beginnen die Linien bei 3 von
 * links und 3,5 von oben und sind 26 breit. Die Rechnungen richten also die Linien aus, nicht die Box.
 */

/** Unter dem Formular so breit wie der Inhalt, daneben etwas höher als der Platz bis zum Rand. */
const SIZE = "[--size:calc(100cqw*32/26)] tablet:landscape:[--size:138cqh]";

/**
 * Unter dem Formular: Höher ist der sichtbare Teil nie. Auf hohen Handys rückt das Zeichen deshalb nach unten und
 * bleibt angeschnitten. Mit `cqh` ginge es nicht, Chrome rechnet hier mit der Höhe 0.
 */
const VISIBLE = "shrink basis-[calc(var(--size)*0.66)] tablet:landscape:flex-1";

/**
 * Oben beginnen die Linien neben dem Formular auf der Höhe der Überschrift. Rechts enden sie am Rand des Inhalts.
 * Sind sie dafür zu breit, schneidet sie das Fenster dort an, statt dass sie ins Formular ragen.
 */
const PLACE =
  "top-[calc(var(--size)*-3.5/32)] left-[calc(var(--size)*-3/32)] tablet:landscape:top-[calc(0.75rem-var(--size)*3.5/32)] tablet:landscape:left-[calc(max(0px,100cqw-var(--size)*26/32)-var(--size)*3/32)]";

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
