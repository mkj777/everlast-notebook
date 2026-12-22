"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type DragEvent } from "react";
import { NotebookMenu } from "@/app/notebooks/notebook-menu";
import { TitleField } from "@/app/notebooks/title-field";
import { useNotebookRemoval } from "@/app/notebooks/use-notebook-removal";
import { ConfirmDialog } from "@/components/dialog";
import { EmptyState } from "@/components/empty-state";
import { Tab, TabArea, TabList, Tabs } from "@/components/tabs";
import { showToast } from "@/components/toast";
import type { Notebook } from "@/modules/notebooks/domain/notebook";
import type { Source } from "@/modules/sources/domain/source";
import { DocumentPanel } from "./document-panel";
import { displayName, type FileEntry } from "./file-entry";
import { FilesPanel } from "./files-panel";
import { useFiles } from "./use-files";

type Area = "files" | "chat" | "document";

const PANEL = "min-h-0 flex-col overflow-hidden rounded-panel bg-surface";

const hasFiles = (event: DragEvent) =>
  event.dataTransfer.types.includes("Files");

/** Ein Notebook: Dateien, Chat und die geöffnete Datei. Die Aufteilung steht in docs/design-system.md. */
export function Workspace({
  notebook,
  initialSources,
}: {
  notebook: Notebook;
  initialSources: Source[];
}) {
  const { files, add, remove, retry, isLocal } = useFiles(
    notebook.id,
    initialSources,
  );
  const [area, setArea] = useState<Area>("files");
  const [openId, setOpenId] = useState<string>();
  const open = files.find(({ id }) => id === openId);
  // Ist die offene Datei weg, bleibt auf dem Handy sonst ein leerer Bildschirm.
  const shown = area === "document" && !open ? "files" : area;

  const router = useRouter();
  const menuButton = useRef<HTMLButtonElement>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const notebookRemoval = useNotebookRemoval(() => {
    // Ersetzt den Eintrag im Verlauf: „Zurück“ soll nicht ins gelöschte Notebook führen.
    router.replace("/");
    router.refresh();
  });

  const [dragging, setDragging] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const removal = useRemoval(remove);

  const askToRemove = (file: FileEntry) => {
    // Was nie beim Server lag, kann man nicht verlieren.
    if (isLocal(file.id)) void remove(file.id);
    else removal.ask(file);
  };

  // Handy: ein Bereich. Tablet: Chat und daneben Dateien oder Dokument. Desktop: alles.
  const visible = (name: Area) => (shown === name ? "flex" : "hidden");

  return (
    <main
      // Die ganze Seite nimmt Dateien an. Daneben abgelegt, würde der Browser das PDF statt der App öffnen.
      onDragOver={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setDragging(false);
      }}
      onDrop={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setDragging(false);
        void add([...event.dataTransfer.files]);
      }}
    >
      <Tabs
        value={shown}
        onValueChange={setArea}
        className="flex h-dvh flex-col gap-2 p-2"
      >
        {shown !== "document" && (
          <TabList label="Bereich" className="tablet:hidden">
            <Tab value="files">Dateien</Tab>
            <Tab value="chat">Chat</Tab>
          </TabList>
        )}
        <div
          className={`grid min-h-0 flex-1 grid-cols-1 gap-2 tablet:grid-cols-2 ${open ? "desktop:grid-cols-[var(--container-rail)_minmax(0,1fr)_minmax(0,1fr)]" : "desktop:grid-cols-[var(--container-rail)_minmax(0,1fr)]"}`}
        >
          <TabArea
            value="files"
            label="Dateien"
            className={`${PANEL} ${visible("files")} ${shown === "document" ? "" : "tablet:flex"} desktop:flex ${dragging ? "outline-2 -outline-offset-2 outline-accent" : ""}`}
          >
            <FilesPanel
              title={
                editingTitle ? (
                  <TitleField
                    notebook={notebook}
                    onDone={({ byKeyboard }) => {
                      setEditingTitle(false);
                      if (byKeyboard) menuButton.current?.focus();
                    }}
                  />
                ) : (
                  <h1 className="text-title">
                    <button
                      type="button"
                      title="Umbenennen"
                      onClick={() => setEditingTitle(true)}
                      className="line-clamp-2 w-full cursor-text rounded-control px-3 py-2 text-left wrap-anywhere -outline-offset-2 transition-colors hover:bg-surface-raised"
                    >
                      {notebook.title}
                    </button>
                  </h1>
                )
              }
              editingTitle={editingTitle}
              menu={
                <NotebookMenu
                  title={notebook.title}
                  button={menuButton}
                  onRename={() => setEditingTitle(true)}
                  onDelete={() =>
                    notebookRemoval.ask({
                      ...notebook,
                      sourceCount: files.filter(({ id }) => !isLocal(id))
                        .length,
                    })
                  }
                />
              }
              files={files}
              openId={openId}
              addButton={addButton}
              onAdd={(added) => void add(added)}
              onOpen={({ id }) => {
                setOpenId(id);
                setArea("document");
              }}
              onRemove={askToRemove}
            />
          </TabArea>
          <TabArea
            value="chat"
            label="Chat"
            className={`${PANEL} ${visible("chat")} tablet:flex`}
          >
            <ChatPlaceholder
              ready={files.some(({ state }) => state.status === "ready")}
            />
          </TabArea>
          {open && (
            <section
              aria-label="Dokument"
              className={`${PANEL} ${visible("document")} desktop:flex`}
            >
              <DocumentPanel
                file={open}
                onClose={() => {
                  setOpenId(undefined);
                  setArea("files");
                }}
                onRemove={() => askToRemove(open)}
                onRetry={() => void retry(open.id)}
              />
            </section>
          )}
        </div>
      </Tabs>
      <ConfirmDialog
        {...removal.dialog}
        // Nach dem Entfernen gibt es den Auslöser nicht mehr.
        finalFocus={() =>
          files.some(({ id }) => id === removal.id) ? true : addButton.current
        }
      />
      <ConfirmDialog {...notebookRemoval.dialog} finalFocus={menuButton} />
    </main>
  );
}

/** Fragt nach, entfernt und zeigt einen Fehler im Dialog. */
function useRemoval(remove: (id: string) => Promise<boolean>) {
  // Die Datei bleibt stehen, während der Dialog ausblendet.
  const [file, setFile] = useState<FileEntry>();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  return {
    id: file?.id,
    ask(target: FileEntry) {
      setFile(target);
      setError(undefined);
      setOpen(true);
    },
    dialog: {
      open,
      onOpenChange: setOpen,
      title: `„${file ? displayName(file) : ""}“ entfernen?`,
      description:
        file?.state.status === "ready"
          ? "Antworten, die sich auf die Datei stützen, bleiben lesbar. Ihre Zitate lassen sich nicht mehr öffnen."
          : "Die Datei wird gelöscht. Du kannst sie jederzeit neu hinzufügen.",
      action: "Datei entfernen",
      busy,
      error,
      async onConfirm() {
        if (!file) return;
        setBusy(true);
        const removed = await remove(file.id);
        setBusy(false);
        if (!removed)
          return setError(
            "Das hat nicht geklappt, die Datei ist noch da. Versuch es erneut.",
          );
        setOpen(false);
        showToast("Datei entfernt");
      },
    },
  };
}

/** Bis der Chat kommt (#7). */
function ChatPlaceholder({ ready }: { ready: boolean }) {
  return ready ? (
    <EmptyState icon={null} title="Deine Dateien sind bereit">
      Fragen dazu kannst du hier bald stellen.
    </EmptyState>
  ) : (
    <EmptyState icon={null} title="Füge zuerst eine Datei hinzu">
      Hier geht es weiter, sobald eine Datei bereit ist.
    </EmptyState>
  );
}
