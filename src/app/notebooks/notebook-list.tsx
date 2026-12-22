"use client";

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
import { Plus, TriangleAlert } from "@/components/icons";
import { NOTEBOOK_GRID, NotebooksSkeleton } from "@/components/skeleton";
import type { NotebookSummary } from "@/modules/notebooks/domain/notebook";
import { DEFAULT_TITLE } from "@/modules/notebooks/domain/title";
import { createNotebookAction } from "./actions";
import { NotebookTile } from "./notebook-tile";
import { useNotebookRemoval } from "./use-notebook-removal";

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
      .map(({ usedAt }) => usedAt.getTime()),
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

type Overview = {
  notebooks: NotebookSummary[];
  /** Vom Server, damit „Heute“ beim Übernehmen im Browser gleich bleibt. */
  now: Date;
};

/** Die ganze Übersicht. Kopfzeile und Profil stehen sofort da, die Liste kommt nach. */
export function NotebookList({
  overview,
  profile,
}: {
  overview: Promise<Overview>;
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
              <IfAny overview={overview} removed={removed}>
                {create}
              </IfAny>
            </Suspense>
            {profile}
          </>
        }
      >
        <h1 className="truncate text-title">Notebooks</h1>
      </AppHeader>
      <main className="flex flex-1 flex-col">
        {createFailed && (
          <p role="alert" className="px-3 pb-4 text-label text-danger">
            <IconText icon={TriangleAlert}>
              Das Notebook konnte nicht angelegt werden. Versuch es erneut.
            </IconText>
          </p>
        )}
        <Suspense fallback={<NotebooksSkeleton />}>
          <List
            overview={overview}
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
  overview,
  removed,
  children,
}: {
  overview: Promise<Overview>;
  removed: string[];
  children: ReactNode;
}) {
  return without(use(overview).notebooks, removed).length > 0 && children;
}

function List({
  overview,
  removed,
  onRemoved,
  create,
  createButton,
}: {
  overview: Promise<Overview>;
  removed: string[];
  onRemoved: (id: string) => void;
  create: ReactNode;
  createButton: RefObject<HTMLButtonElement | null>;
}) {
  const { notebooks: all, now } = use(overview);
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
        <ul className={NOTEBOOK_GRID}>
          {shown.map((notebook, index) => (
            <NotebookTile
              key={notebook.id}
              notebook={notebook}
              latest={index === 0}
              now={now}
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
