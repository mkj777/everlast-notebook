"use client";

import { useState } from "react";
import { Chat } from "./chat";
import { Document } from "./document";
import { Files } from "./files";
import { useWorkspace } from "./workspace";

type Area = "files" | "chat" | "document";

const PANEL = "min-h-0 flex-col overflow-hidden rounded-panel bg-surface";

/**
 * Die App-Ansicht, nur aus Tokens. Ein Muster und keine Komponente: Die Bausteine der App
 * entstehen auf Base UI unter src/components.
 */
export function Scene() {
  const workspace = useWorkspace();
  const [area, setArea] = useState<Area>("chat");
  const { file } = workspace;

  // Handy: ein Bereich. Tablet: Chat und daneben Dateien oder Dokument. Desktop: alles.
  const visible = {
    files: area === "files" ? "flex" : "hidden",
    chat: area === "chat" ? "flex" : "hidden",
    document: area === "document" ? "flex" : "hidden",
  };

  return (
    <div className="flex h-dvh max-h-[60rem] min-h-[40rem] flex-col gap-2 p-2">
      {area !== "document" && (
        <div
          role="group"
          aria-label="Bereich"
          className="grid grid-cols-2 gap-1 rounded-panel bg-surface p-1 tablet:hidden"
        >
          <Tab pressed={area === "files"} onClick={() => setArea("files")}>
            Dateien
          </Tab>
          <Tab pressed={area === "chat"} onClick={() => setArea("chat")}>
            Chat
          </Tab>
        </div>
      )}
      <div
        className={`grid min-h-0 flex-1 grid-cols-1 gap-2 tablet:grid-cols-2 ${file ? "desktop:grid-cols-[var(--container-rail)_minmax(0,1fr)_minmax(0,1fr)]" : "desktop:grid-cols-[var(--container-rail)_minmax(0,1fr)]"}`}
      >
        <section
          aria-label="Dateien"
          className={`${PANEL} ${visible.files} ${area === "document" ? "" : "tablet:flex"} desktop:flex`}
        >
          <Files
            workspace={workspace}
            onOpen={(id) => {
              workspace.openFile(id);
              setArea("document");
            }}
          />
        </section>
        <section
          aria-label="Chat"
          className={`${PANEL} ${visible.chat} tablet:flex`}
        >
          <Chat
            workspace={workspace}
            onCite={(number) => {
              workspace.openCitation(number);
              setArea("document");
            }}
          />
        </section>
        {file && (
          <section
            aria-label="Dokument"
            className={`${PANEL} ${visible.document} desktop:flex`}
          >
            <Document
              file={file}
              workspace={workspace}
              onClose={() => {
                workspace.close();
                setArea("chat");
              }}
            />
          </section>
        )}
      </div>
    </div>
  );
}

function Tab({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className="min-h-target rounded-control text-label font-medium text-ink-muted transition-colors hover:text-ink aria-pressed:bg-surface-raised aria-pressed:text-ink forced-colors:aria-pressed:underline"
    >
      {children}
    </button>
  );
}
