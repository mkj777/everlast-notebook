"use client";

import { useRef, useState } from "react";
import { ProfileButton } from "@/app/profile-button";
import { NotebookMenu } from "@/app/notebooks/notebook-menu";
import { AppHeader } from "@/components/app-header";
import { Button, IconButton } from "@/components/button";
import { ConfirmDialog } from "@/components/dialog";
import { Files as FilesIcon, MessageCircle, Plus } from "@/components/icons";
import { Tab, TabArea, TabList, Tabs } from "@/components/tabs";
import { showToast } from "@/components/toast";
import { Chat } from "./chat";
import { Document } from "./document";
import { Files } from "./files";
import { useWorkspace, type SourceFile } from "./workspace";

type Area = "files" | "chat" | "document";

const PANEL = "min-h-0 flex-col overflow-hidden rounded-panel bg-surface";

/** Die App-Ansicht, zusammengesetzt aus src/components. Der Rest ist ein Muster, keine Komponente. */
export function Scene({ loading = false }: { loading?: boolean }) {
  const workspace = useWorkspace();
  const [area, setArea] = useState<Area>("chat");
  const { file } = workspace;

  // Die Datei bleibt stehen, während der Dialog ausblendet.
  const [removing, setRemoving] = useState<SourceFile>();
  const [confirming, setConfirming] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const askToRemove = (target: SourceFile) => {
    setRemoving(target);
    setConfirming(true);
  };

  // Handy: ein Bereich. Tablet: Chat und daneben Dateien oder Dokument. Desktop: alles.
  const visible = {
    files: area === "files" ? "flex" : "hidden",
    chat: area === "chat" ? "flex" : "hidden",
    document: area === "document" ? "flex" : "hidden",
  };

  return (
    <Tabs
      value={area}
      onValueChange={setArea}
      className="flex h-dvh max-h-[60rem] min-h-[40rem] flex-col p-2"
    >
      <AppHeader
        landing={false}
        className={area === "document" ? "max-tablet:hidden" : ""}
        actions={
          <>
            <div
              className={
                area === "document"
                  ? "max-tablet:hidden desktop:hidden"
                  : "hidden"
              }
            >
              <Button
                icon={<Plus />}
                aria-label="Datei hinzufügen"
                onClick={workspace.add}
              >
                Datei
              </Button>
            </div>
            <div className={area === "chat" ? "tablet:hidden" : "hidden"}>
              <IconButton
                label="Datei hinzufügen"
                variant="standard"
                onClick={workspace.add}
              >
                <Plus />
              </IconButton>
            </div>
            <ProfileButton email="lena@example.com" />
          </>
        }
      >
        <h1 className="truncate text-title tablet:px-2">Arbeitszeit</h1>
        <NotebookMenu
          title="Arbeitszeit"
          button={menuButton}
          onRename={() => showToast("Umbenannt")}
          onClear={() => showToast("Verlauf geleert")}
          onDelete={() => showToast("Notebook gelöscht")}
        />
      </AppHeader>
      {area !== "document" && (
        <TabList label="Bereich" className="mb-2 tablet:hidden">
          <Tab value="files" icon={<FilesIcon />}>
            Dateien
          </Tab>
          <Tab value="chat" icon={<MessageCircle />}>
            Chat
          </Tab>
        </TabList>
      )}
      <div
        className={`grid min-h-0 flex-1 grid-cols-1 gap-2 tablet:grid-cols-2 ${file ? "desktop:grid-cols-[var(--container-rail)_minmax(0,1fr)_minmax(0,1fr)]" : "desktop:grid-cols-[var(--container-rail)_minmax(0,1fr)]"}`}
      >
        <TabArea
          value="files"
          label="Dateien"
          className={`min-h-0 flex-col gap-2 ${visible.files} ${area === "document" ? "" : "tablet:flex"} desktop:flex`}
        >
          <Files
            loading={loading}
            workspace={workspace}
            addButton={addButton}
            onRemove={askToRemove}
            onOpen={(id) => {
              workspace.openFile(id);
              setArea("document");
            }}
          />
        </TabArea>
        <TabArea
          value="chat"
          label="Chat"
          className={`${PANEL} ${visible.chat} tablet:flex`}
        >
          <Chat
            loading={loading}
            workspace={workspace}
            onCite={(number) => {
              workspace.openCitation(number);
              setArea("document");
            }}
          />
        </TabArea>
        {file && (
          <section
            aria-label="Dokument"
            className={`${PANEL} ${visible.document} desktop:flex`}
          >
            <Document
              loading={loading}
              file={file}
              workspace={workspace}
              onRemove={() => askToRemove(file)}
              onClose={() => {
                workspace.close();
                setArea("chat");
              }}
            />
          </section>
        )}
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`„${removing?.name}“ entfernen?`}
        description="Antworten, die sich auf die Datei stützen, bleiben lesbar. Ihre Zitate lassen sich nicht mehr öffnen."
        action="Datei entfernen"
        // Nach dem Entfernen gibt es den Auslöser nicht mehr.
        finalFocus={() =>
          workspace.files.some(({ id }) => id === removing?.id)
            ? true
            : addButton.current
        }
        onConfirm={() => {
          if (!removing) return;
          workspace.remove(removing.id);
          if (area === "document") setArea("files");
          setConfirming(false);
          showToast("Datei entfernt");
        }}
      />
    </Tabs>
  );
}
