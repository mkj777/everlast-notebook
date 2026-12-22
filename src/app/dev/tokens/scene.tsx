"use client";

import { useRef, useState } from "react";
import { ConfirmDialog } from "@/components/dialog";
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
      className="flex h-dvh max-h-[60rem] min-h-[40rem] flex-col gap-2 p-2"
    >
      {area !== "document" && (
        <TabList label="Bereich" className="tablet:hidden">
          <Tab value="files">Dateien</Tab>
          <Tab value="chat">Chat</Tab>
        </TabList>
      )}
      <div
        className={`grid min-h-0 flex-1 grid-cols-1 gap-2 tablet:grid-cols-2 ${file ? "desktop:grid-cols-[var(--container-rail)_minmax(0,1fr)_minmax(0,1fr)]" : "desktop:grid-cols-[var(--container-rail)_minmax(0,1fr)]"}`}
      >
        <TabArea
          value="files"
          label="Dateien"
          className={`${PANEL} ${visible.files} ${area === "document" ? "" : "tablet:flex"} desktop:flex`}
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
