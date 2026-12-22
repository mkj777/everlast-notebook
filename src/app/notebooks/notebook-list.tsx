"use client";

import Link from "next/link";
import { unstable_rethrow, useRouter } from "next/navigation";
import {
  Suspense,
  use,
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
  type RefObject,
} from "react";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/button";
import { ConfirmDialog } from "@/components/dialog";
import { EmptyState } from "@/components/empty-state";
import { FileIcon } from "@/components/file-icon";
import { IconText } from "@/components/icon-text";
import { FileText, Plus, TriangleAlert } from "@/components/icons";
import { NotebooksSkeleton } from "@/components/skeleton";
import type { NotebookSummary } from "@/modules/notebooks/domain/notebook";
import { DEFAULT_TITLE } from "@/modules/notebooks/domain/title";
import { createNotebookAction } from "./actions";
import { NotebookMenu } from "./notebook-menu";
import { TitleField } from "./title-field";
import { useNotebookRemoval } from "./use-notebook-removal";

// Feste Zeitzone, sonst rechnen Server und Browser verschieden.
const DATE = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "medium",
  timeZone: "Europe/Berlin",
});

const TITLE_POLL_MS = 3_000;
/** So lange nach der letzten Datei kann der automatische Titel noch kommen. */
const TITLE_MS = 60_000;

/** Wer gleich nach dem Hochladen zurückgeht, sieht den automatischen Titel hier erscheinen. */
function useNewTitles(notebooks: NotebookSummary[]) {
  const router = useRouter();
  const unnamed = notebooks.filter(({ title }) => title === DEFAULT_TITLE);
  // „Zurück“ zeigt die Liste von vorhin. Einmal nachfragen, ob inzwischen Dateien oder ein Titel da sind.
  const stale = useRef(unnamed.length > 0);
  useEffect(() => {
    if (stale.current) router.refresh();
    stale.current = false;
  }, [router]);

  const addedAt = Math.max(
    0,
    ...unnamed
      .filter(({ sourceCount }) => sourceCount > 0)
      .map(({ changedAt }) => changedAt.getTime()),
  );
  useEffect(() => {
    if (Date.now() - addedAt > TITLE_MS) return;
    const timer = setInterval(() => {
      if (Date.now() - addedAt > TITLE_MS) clearInterval(timer);
      else router.refresh();
    }, TITLE_POLL_MS);
    return () => clearInterval(timer);
  }, [addedAt, router]);
}

/** Die ganze Übersicht. Kopfzeile und Profil stehen sofort da, die Liste kommt nach. */
export function NotebookList({
  notebooks,
  profile,
}: {
  notebooks: Promise<NotebookSummary[]>;
  profile: ReactNode;
}) {
  const [creating, startCreating] = useTransition();
  const [createFailed, setCreateFailed] = useState(false);
  /** Schon gelöscht, aber noch in der Liste vom Server. */
  const [removed, setRemoved] = useState<string[]>([]);
  const createButton = useRef<HTMLButtonElement>(null);

  const create = (
    <Button
      ref={createButton}
      variant="primary"
      icon={<Plus />}
      aria-label="Neues Notebook"
      busy={creating}
      onClick={() => {
        setCreateFailed(false);
        startCreating(async () => {
          await createNotebookAction().catch((error: unknown) => {
            // Auch bei Erfolg lehnt die Action ab: `redirect()` ist kein Fehler.
            unstable_rethrow(error);
            setCreateFailed(true);
          });
        });
      }}
    >
      Notebook
    </Button>
  );

  return (
    <div className="flex min-h-dvh flex-col p-safe">
      <AppHeader
        home
        actions={
          <>
            <Suspense>
              <IfAny notebooks={notebooks} removed={removed}>
                {create}
              </IfAny>
            </Suspense>
            {profile}
          </>
        }
      >
        <h1 className="truncate text-title">Notebooks</h1>
      </AppHeader>
      <main className="mx-auto flex w-full max-w-reading flex-1 flex-col py-2 tablet:py-10">
        {createFailed && (
          <p role="alert" className="mb-4 text-label text-danger">
            <IconText icon={TriangleAlert}>
              Das Notebook konnte nicht angelegt werden. Versuch es erneut.
            </IconText>
          </p>
        )}
        <Suspense fallback={<NotebooksSkeleton />}>
          <List
            notebooks={notebooks}
            removed={removed}
            onRemoved={(id) => setRemoved([...removed, id])}
            create={create}
            createButton={createButton}
          />
        </Suspense>
      </main>
    </div>
  );
}

const without = (notebooks: NotebookSummary[], removed: string[]) =>
  notebooks.filter(({ id }) => !removed.includes(id));

/** Ohne Notebooks steht „Hinzufügen“ in der Mitte der Seite und nicht noch einmal in der Kopfzeile. */
function IfAny({
  notebooks,
  removed,
  children,
}: {
  notebooks: Promise<NotebookSummary[]>;
  removed: string[];
  children: ReactNode;
}) {
  return without(use(notebooks), removed).length > 0 && children;
}

function List({
  notebooks,
  removed,
  onRemoved,
  create,
  createButton,
}: {
  notebooks: Promise<NotebookSummary[]>;
  removed: string[];
  onRemoved: (id: string) => void;
  create: ReactNode;
  createButton: RefObject<HTMLButtonElement | null>;
}) {
  const all = use(notebooks);
  useNewTitles(all);
  const removal = useNotebookRemoval(onRemoved);
  const opener = useRef<HTMLButtonElement>(null);
  const shown = without(all, removed);

  return (
    <>
      {shown.length === 0 ? (
        <EmptyState
          icon={<FileIcon format="PDF" className="w-16" />}
          title="Leg dein erstes Notebook an"
          action={create}
        >
          Darin sammelst du PDFs zu einem Thema und stellst Fragen dazu.
        </EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-2">
          {shown.map((notebook) => (
            <NotebookRow
              key={notebook.id}
              notebook={notebook}
              onDelete={(menuButton) => {
                opener.current = menuButton;
                removal.ask(notebook);
              }}
            />
          ))}
        </ul>
      )}
      <ConfirmDialog
        {...removal.dialog}
        // Abgebrochen geht der Fokus zurück, nach dem Löschen gibt es den Auslöser nicht mehr.
        finalFocus={() =>
          opener.current?.isConnected ? opener.current : createButton.current
        }
      />
    </>
  );
}

function NotebookRow({
  notebook,
  onDelete,
}: {
  notebook: NotebookSummary;
  onDelete: (menuButton: HTMLButtonElement | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  return (
    <li className="flex items-center rounded-control border border-transparent bg-surface-raised pr-2 transition-colors hover:bg-surface-hover">
      {editing ? (
        <div className="min-w-0 flex-1 p-4">
          <TitleField
            notebook={notebook}
            onDone={({ byKeyboard }) => {
              setEditing(false);
              if (byKeyboard) menuButton.current?.focus();
            }}
          />
        </div>
      ) : (
        <Link
          href={`/notebooks/${notebook.id}`}
          className="grid min-w-0 flex-1 gap-1 rounded-control p-4 -outline-offset-2"
        >
          <span className="line-clamp-2 text-title wrap-anywhere">
            {notebook.title}
          </span>
          <span className="flex gap-3 text-caption text-ink-muted tabular-nums">
            <IconText icon={FileText} small>
              {notebook.sourceCount}
              <span className="sr-only">
                {notebook.sourceCount === 1 ? " Datei" : " Dateien"}
              </span>
            </IconText>
            geändert am {DATE.format(notebook.changedAt)}
          </span>
        </Link>
      )}
      <NotebookMenu
        title={notebook.title}
        button={menuButton}
        onRename={() => setEditing(true)}
        onDelete={() => onDelete(menuButton.current)}
      />
    </li>
  );
}
