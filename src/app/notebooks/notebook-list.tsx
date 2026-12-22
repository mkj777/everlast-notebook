"use client";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/button";
import { ConfirmDialog } from "@/components/dialog";
import { EmptyState } from "@/components/empty-state";
import { FileIcon } from "@/components/file-icon";
import { Plus } from "@/components/icons";
import type { NotebookSummary } from "@/modules/notebooks/domain/notebook";
import { createNotebookAction } from "./actions";
import { NotebookMenu } from "./notebook-menu";
import { TitleField } from "./title-field";
import { countFiles, useNotebookRemoval } from "./use-notebook-removal";

// Feste Zeitzone, sonst rechnen Server und Browser verschieden.
const DATE = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "medium",
  timeZone: "Europe/Berlin",
});

export function NotebookList({ notebooks }: { notebooks: NotebookSummary[] }) {
  const [creating, startCreating] = useTransition();
  const [createFailed, setCreateFailed] = useState(false);
  /** Schon gelöscht, aber noch in der Liste vom Server. */
  const [removed, setRemoved] = useState<string[]>([]);
  const removal = useNotebookRemoval((id) => setRemoved([...removed, id]));
  const createButton = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const shown = notebooks.filter(({ id }) => !removed.includes(id));

  const create = (
    <Button
      ref={createButton}
      variant="primary"
      icon={<Plus />}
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
      Neues Notebook
    </Button>
  );

  return (
    <>
      <div className="mb-8 flex min-h-target flex-wrap items-center justify-between gap-4">
        <h1 className="text-display">Notebooks</h1>
        {shown.length > 0 && create}
      </div>
      {createFailed && (
        <p role="alert" className="mb-4 text-label text-danger">
          Das Notebook konnte nicht angelegt werden. Versuch es erneut.
        </p>
      )}
      {shown.length === 0 ? (
        <EmptyState
          icon={<FileIcon format="PDF" className="w-12" />}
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
          <span className="text-caption text-ink-muted">
            {countFiles(notebook.sourceCount)}, geändert am{" "}
            {DATE.format(notebook.changedAt)}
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
