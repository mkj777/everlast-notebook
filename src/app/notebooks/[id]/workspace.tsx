"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { NotebookMenu } from "@/app/notebooks/notebook-menu";
import { TitleField } from "@/app/notebooks/title-field";
import { useNotebookRemoval } from "@/app/notebooks/use-notebook-removal";
import { ConfirmDialog } from "@/components/dialog";
import { Tab, TabArea, TabList, Tabs } from "@/components/tabs";
import { showToast } from "@/components/toast";
import { useAboveKeyboard } from "@/components/use-above-keyboard";
import type { Exchange } from "@/modules/conversation/domain/exchange";
import type { Notebook } from "@/modules/notebooks/domain/notebook";
import { DEFAULT_TITLE } from "@/modules/notebooks/domain/title";
import type { Source } from "@/modules/sources/domain/source";
import { ChatPanel } from "./chat-panel";
import { DocumentPanel, type OpenCitation } from "./document-panel";
import { displayName, type FileEntry } from "./file-entry";
import { FilesPanel } from "./files-panel";
import { useFiles } from "./use-files";

type Area = "files" | "chat" | "document";

// Niedrig scrollt der ganze Bereich. Zwischen Kopf und Profil bliebe sonst kaum Platz.
const PANEL =
  "min-h-0 flex-col overflow-hidden rounded-panel bg-surface short:overflow-y-auto";

const hasFiles = (event: DragEvent) =>
  event.dataTransfer.types.includes("Files");

/** Ein Notebook: Dateien, Chat und die geöffnete Datei. Die Aufteilung steht in docs/design-system.md. */
/** Der Server vergibt den Titel, gleich nachdem er das Ergebnis der Datei gespeichert hat. */
const TITLE_DELAY_MS = 2_000;

export function Workspace({
  notebook,
  initialSources,
  initialExchanges,
  profile,
}: {
  notebook: Notebook;
  initialSources: Source[];
  initialExchanges: Exchange[];
  profile: ReactNode;
}) {
  const { files, add, remove, retry, isLocal } = useFiles(
    notebook.id,
    initialSources,
  );
  // Auf dem Handy ist nur ein Bereich zu sehen. Wer schon gefragt hat, will zurück zu seinen Antworten.
  const [area, setArea] = useState<Area>(
    initialExchanges.length > 0 ? "chat" : "files",
  );
  const {
    file: open,
    citation,
    from,
    panel,
    scroller,
    openFile,
    openCitation,
    step,
    close,
  } = useDocument(files, setArea);
  // Ist die offene Datei weg, bleibt auf dem Handy sonst ein leerer Bildschirm.
  const shown = area === "document" && !open ? "files" : area;

  const root = useAboveKeyboard();
  const router = useRouter();
  // Mit jeder fertigen oder gescheiterten Datei kann auch der Titel kommen, vielleicht einen Moment später.
  // `refresh` erneuert auch die Übersicht, zu der „Zurück“ führt.
  const settled = files.filter(
    ({ state, summary }) =>
      state.status === "failed" || summary.status === "ready",
  ).length;
  const seenSettled = useRef(settled);
  const unnamed = notebook.title === DEFAULT_TITLE;
  useEffect(() => {
    if (settled === seenSettled.current) return;
    if (!unnamed) {
      seenSettled.current = settled;
      return;
    }
    router.refresh();
    const again = setTimeout(() => {
      seenSettled.current = settled;
      router.refresh();
    }, TITLE_DELAY_MS);
    return () => clearTimeout(again);
  }, [settled, unnamed, router]);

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
        ref={root}
        value={shown}
        onValueChange={setArea}
        className="@container-size flex h-dvh flex-col gap-2 p-safe"
      >
        {shown !== "document" && (
          <TabList label="Bereich" className="tablet:hidden tiny:hidden">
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
                      className="min-h-target w-full cursor-text rounded-control px-3 py-2 text-left wrap-anywhere -outline-offset-2 transition-colors hover:bg-surface-raised"
                    >
                      {/* Eigenes Element: Im Innenabstand wäre sonst die dritte Zeile angeschnitten zu sehen. */}
                      <span className="line-clamp-2">{notebook.title}</span>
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
              openId={open?.id}
              addButton={addButton}
              onAdd={(added) => void add(added)}
              onOpen={({ id }) => openFile(id)}
              onRemove={askToRemove}
              profile={profile}
            />
          </TabArea>
          <TabArea
            value="chat"
            label="Chat"
            className={`${PANEL} ${visible("chat")} tablet:flex`}
          >
            <ChatPanel
              notebookId={notebook.id}
              initialExchanges={initialExchanges}
              files={files}
              citation={citation}
              onCitation={openCitation}
            />
          </TabArea>
          {open && (
            <section
              ref={panel}
              aria-label="Dokument"
              tabIndex={-1}
              onKeyDown={(event) => {
                if (event.key === "Escape") close();
              }}
              className={`${PANEL} ${visible("document")} desktop:flex`}
            >
              <DocumentPanel
                // Jede Datei beginnt ohne die gemerkte Seite der vorigen.
                key={open.id}
                file={open}
                citation={citation}
                back={
                  from === "chat" ? "Zurück zum Chat" : "Zurück zu den Dateien"
                }
                scroller={scroller}
                onCitation={step}
                onClose={close}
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

type OpenDocument = {
  id: string;
  citation?: OpenCitation;
  /** Der Bereich, aus dem es geöffnet wurde. Dorthin führt Schließen zurück. */
  from: "files" | "chat";
};

/**
 * Welche Datei offen ist, an welchem Zitat, und wohin der Fokus beim Öffnen und Schließen geht. Auf dem Handy
 * füllt sie den Bildschirm wie eine eigene Seite. Dort bekommt sie einen Eintrag im Verlauf, damit „Zurück“
 * sie schließt und nicht das Notebook.
 */
function useDocument(files: FileEntry[], setArea: (area: Area) => void) {
  const [open, setOpen] = useState<OpenDocument>();
  const file = files.find(({ id }) => id === open?.id);
  const panel = useRef<HTMLElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  /** Der oberste Eintrag im Verlauf gehört dem Dokument. */
  const inHistory = useRef(false);

  function hide() {
    flushSync(() => {
      setOpen(undefined);
      setArea(open?.from ?? "files");
    });
    if (opener.current instanceof HTMLElement) opener.current.focus();
  }

  const onBack = useEffectEvent(() => {
    if (!inHistory.current) return;
    inHistory.current = false;
    hide();
  });
  useEffect(() => {
    const back = () => onBack();
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, []);

  // Ein Neuladen vergisst das offene Dokument, der Verlauf behält seinen Eintrag. Der wird abgeräumt.
  const checkedHistory = useRef(false);
  useEffect(() => {
    if (checkedHistory.current) return;
    checkedHistory.current = true;
    if (history.state?.document) history.back();
  }, []);
  // `router.refresh` überschreibt den Stand im Eintrag. Ohne neue Marke ginge er beim Neuladen nicht weg.
  useEffect(() => {
    if (inHistory.current && !history.state?.document)
      history.replaceState({ ...history.state, document: true }, "");
  });

  const gone = open !== undefined && !file;
  useEffect(() => {
    // Die offene Datei wurde entfernt. Ihr Eintrag im Verlauf täte nichts mehr.
    if (!gone || !inHistory.current) return;
    inHistory.current = false;
    history.back();
  }, [gone]);

  function show(next: OpenDocument) {
    if (!inHistory.current && matchMedia("(width < 48rem)").matches) {
      history.pushState({ document: true }, "");
      inHistory.current = true;
    }
    opener.current = document.activeElement;
    // Der Fokus kann erst hin, wenn der Bereich zu sehen ist.
    flushSync(() => {
      setOpen(next);
      setArea("document");
    });
    // Mit Pfeiltasten lässt sich gleich scrollen. Eine Datei, die nicht bereit ist, scrollt nicht.
    (scroller.current ?? panel.current)?.focus({ preventScroll: true });
  }

  const fileOf = ({ citations, number }: OpenCitation) =>
    citations[number - 1]!.sourceId;

  return {
    file,
    citation: file && open?.citation,
    from: open?.from,
    panel,
    scroller,
    openFile(id: string) {
      show({ id, from: "files" });
      // War die Datei schon offen, bliebe sie sonst an der alten Stelle.
      scroller.current?.scrollTo({ top: 0, behavior: "instant" });
    },
    openCitation: (citation: OpenCitation) =>
      show({ id: fileOf(citation), citation, from: "chat" }),
    /** Zur nächsten Stelle derselben Datei. Der Fokus bleibt auf dem Knopf. */
    step: (citation: OpenCitation) =>
      setOpen((before) => before && { ...before, citation }),
    close() {
      // Dann schließt `popstate`.
      if (inHistory.current) history.back();
      else hide();
    },
  };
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
