"use client";

import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { LoginState } from "@/app/login/actions";
import { LoginForm } from "@/app/login/login-form";
import { Farewell } from "@/app/profile-button";
import { Button } from "@/components/button";
import { REPLAY } from "@/components/intro-script";
import { Question } from "@/components/chat";
import { Mark, type MarkState } from "@/components/mark";
import {
  NotebooksSkeleton,
  SummarySkeleton,
  TopicSkeleton,
} from "@/components/skeleton";
import { Waiting } from "@/components/waiting";
import { Scene } from "./scene";

/** Das Zeichen und alles, was sich bewegt. Jede Animation lässt sich noch einmal abspielen. */
export function Motion() {
  return (
    <section
      aria-label="Zeichen und Bewegung"
      className="grid grid-cols-1 gap-2 p-2 tablet:grid-cols-2"
    >
      <Panel title="Zeichen">
        <Sizes />
      </Panel>
      <Panel title="Linien">
        <States />
      </Panel>
      <Panel title="Auftakt und Abmelden">
        <FullScreen />
      </Panel>
      <Panel title="Warten auf eine Antwort">
        <Answering />
      </Panel>
      <Login />
      <Loading />
    </section>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid min-h-[24rem] grid-cols-1 grid-rows-[auto_1fr_auto] gap-6 rounded-panel bg-surface p-4 tablet:p-8">
      <h2 className="text-title">{title}</h2>
      {children}
    </div>
  );
}

function Controls({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-2">{children}</div>;
}

function Sizes() {
  const [run, setRun] = useState(0);
  return (
    <>
      <div className="flex items-end justify-center gap-4 self-center tablet:gap-10">
        <Mark key={run} draw className="size-[10rem]" />
        <Mark className="size-12" />
        <Mark className="size-8" />
        <Mark className="size-4" />
      </div>
      <Controls>
        <Button onClick={() => setRun(run + 1)}>Noch einmal zeichnen</Button>
      </Controls>
    </>
  );
}

const STATES: Record<MarkState, string> = {
  still: "Ruht",
  busy: "Sucht",
  apart: "Findet nichts",
  gone: "Fertig",
};

function States() {
  const [state, setState] = useState<MarkState>("busy");
  return (
    <>
      <Mark state={state} className="size-[10rem] place-self-center" />
      <Controls>
        {Object.entries(STATES).map(([value, label]) => (
          <Button
            key={value}
            aria-pressed={value === state}
            variant={value === state ? "standard" : "outline"}
            onClick={() => setState(value as MarkState)}
          >
            {label}
          </Button>
        ))}
      </Controls>
    </>
  );
}

function FullScreen() {
  const [leaving, setLeaving] = useState(false);
  return (
    <>
      <p className="max-w-popover self-center justify-self-center text-center text-ink-muted">
        Beide laufen über den ganzen Bildschirm. Den Auftakt überspringt ein
        Klick oder eine Taste.
      </p>
      <Controls>
        <Button onClick={() => dispatchEvent(new Event(REPLAY))}>
          Auftakt abspielen
        </Button>
        <Button
          busy={leaving}
          onClick={() => {
            setLeaving(true);
            setTimeout(() => setLeaving(false), 1800);
          }}
        >
          Abmelden abspielen
        </Button>
      </Controls>
      {leaving && createPortal(<Farewell />, document.body)}
    </>
  );
}

function Answering() {
  const [busy, setBusy] = useState(true);
  return (
    <>
      <div className="grid grid-cols-1 content-center gap-4">
        <Question>Wie viele Stunden Ruhe brauche ich nach der Arbeit?</Question>
        <div className="min-h-24">
          <Waiting busy={busy} label="Sucht in 3 Dateien">
            <p className="text-pretty">
              Mindestens elf Stunden am Stück. In Krankenhäusern und Gaststätten
              darf es eine Stunde weniger sein, wenn eine andere Ruhezeit das
              ausgleicht.
            </p>
          </Waiting>
        </div>
      </div>
      <Controls>
        <Button onClick={() => setBusy(!busy)}>
          {busy ? "Antwort zeigen" : "Noch einmal fragen"}
        </Button>
      </Controls>
    </>
  );
}

/** Der echte Login mit nachgestelltem Server. Das Passwort „falsch“ wird abgelehnt. */
async function pretendLogin(
  _previous: LoginState,
  form: FormData,
): Promise<LoginState> {
  await new Promise((resolve) => setTimeout(resolve, 2500));
  return form.get("password") === "falsch"
    ? {
        message: "E-Mail oder Passwort ist falsch.",
        email: String(form.get("email")),
      }
    : null;
}

function Login() {
  return (
    <div className="-mx-2 tablet:col-span-2">
      <LoginForm action={pretendLogin} />
    </div>
  );
}

function Loading() {
  const [loading, setLoading] = useState(true);
  return (
    <div className="-mx-2 grid grid-cols-1 gap-2 tablet:col-span-2">
      <div className="mx-2 flex items-center justify-between gap-2 rounded-panel bg-surface p-2 pl-4 tablet:pl-6">
        <h2 className="text-title">Laden</h2>
        <Button onClick={() => setLoading(!loading)}>
          {loading ? "Inhalt zeigen" : "Noch einmal laden"}
        </Button>
      </div>
      <Scene loading={loading} />
      <div className="px-4 pt-8">
        <NotebooksSkeleton />
      </div>
      <div className="mx-auto w-full max-w-reading px-4 py-8">
        <div className="grid gap-8">
          <SummarySkeleton />
          <TopicSkeleton />
        </div>
      </div>
    </div>
  );
}
