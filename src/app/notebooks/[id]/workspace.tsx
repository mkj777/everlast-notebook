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
import { AddFiles } from "@/components/add-files";
import { AppHeader } from "@/components/app-header";
import { Button, IconButton } from "@/components/button";
import { ConfirmDialog } from "@/components/dialog";
import { Files, MessageCircle, Plus } from "@/components/icons";
import { Tab, TabArea, TabList, Tabs } from "@/components/tabs";
import { showToast } from "@/components/toast";
import { useAboveKeyboard } from "@/components/use-above-keyboard";
import type { Exchange } from "@/modules/conversation/domain/exchange";
import type { Notebook } from "@/modules/notebooks/domain/notebook";
import { DEFAULT_TITLE } from "@/modules/notebooks/domain/title";
import { MAX_FILES } from "@/modules/sources/domain/limits";
import type { Source } from "@/modules/sources/domain/source";
import { ChatPanel } from "./chat-panel";
import { DocumentPanel, type OpenCitation } from "./document-panel";
import { displayName, type FileEntry } from "./file-entry";
import { FilesPanel } from "./files-panel";
import { useChat } from "./use-chat";
import { useClearing } from "./use-clearing";
import { useFiles } from "./use-files";

type Area = "files" | "chat" | "document";

// Niedrig scrollt der ganze Bereich, sonst passte unter dem Kopf des Dokuments kaum etwas.
const PANEL =
  "min-h-0 flex-col overflow-hidden rounded-panel bg-surface short:overflow-y-auto";

const ADD = "Datei hinzufügen";

const hasFiles = (event: DragEvent) =>
  event.dataTransfer.types.includes("Files");

/** Der Server vergibt den Titel, gleich nachdem er das Ergebnis der Datei gespeichert hat. */
const TITLE_DELAY_MS = 2_000;

/** Ein Notebook: Dateien, Chat und die geöffnete Datei. Die Aufteilung steht in docs/design-system.md. */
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
    visit,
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

  const chat = useChat(notebook.id, initialExchanges);
  const clearing = useClearing(chat.clear);

  const menuButton = useRef<HTMLButtonElement>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const notebookRemoval = useNotebookRemoval(() => {
    // Ersetzt den Eintrag im Verlauf: „Zurück“ soll nicht ins gelöschte Notebook führen.
    router.replace("/");
    router.refresh();
  });

  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  // „Datei hinzufügen“ steht bei den Dateien. Sind die gerade nicht zu sehen, steht es in der Kopfzeile: mit
  // Text, auf dem Handy als Symbol.
  const filesAdd = useRef<HTMLButtonElement>(null);
  const wideAdd = useRef<HTMLButtonElement>(null);
  const narrowAdd = useRef<HTMLButtonElement>(null);
  const visibleAdd = () =>
    [filesAdd, wideAdd, narrowAdd]
      .map(({ current }) => current)
      .find((button) => button?.checkVisibility()) ?? null;
  // Was der Server abgelehnt hat, belegt dort keinen Platz.
  const full =
    files.filter(({ id, state }) => state.status !== "failed" || !isLocal(id))
      .length >= MAX_FILES;
  const removal = useRemoval(remove);

  const askToRemove = (file: FileEntry) => {
    // Was nie beim Server lag, kann man nicht verlieren.
    if (isLocal(file.id)) void remove(file.id);
    else removal.ask(file);
  };

  // Handy: ein Bereich. Tablet: Chat und daneben Dateien oder Dokument. Desktop: alles.
  const visible = (name: Area) => (shown === name ? "flex" : "hidden");

  const pickFiles = () => fileInput.current?.click();

  return (
    <div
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
        className="@container-size flex h-dvh flex-col p-safe"
      >
        <AppHeader
          // Beim Umbenennen bleibt sie auch im schmalen Streifen über der Tastatur, sonst wäre das Feld weg.
          className={`${shown === "document" ? "max-tablet:hidden" : ""} ${editingTitle ? "" : "tiny:hidden"}`}
          actions={
            <>
              {files.length > 0 && !full && (
                <>
                  <div
                    className={
                      shown === "document"
                        ? "max-tablet:hidden desktop:hidden"
                        : "hidden"
                    }
                  >
                    <Button
                      ref={wideAdd}
                      icon={<Plus />}
                      aria-label={ADD}
                      onClick={pickFiles}
                    >
                      Datei
                    </Button>
                  </div>
                  <div
                    className={
                      shown === "chat" && !editingTitle
                        ? "tablet:hidden"
                        : "hidden"
                    }
                  >
                    <IconButton
                      ref={narrowAdd}
                      label={ADD}
                      variant="standard"
                      onClick={pickFiles}
                    >
                      <Plus />
                    </IconButton>
                  </div>
                </>
              )}
              {profile}
            </>
          }
        >
          {editingTitle ? (
            <div className="w-full max-w-dialog">
              <TitleField
                notebook={notebook}
                onDone={({ byKeyboard }) => {
                  setEditingTitle(false);
                  if (byKeyboard) menuButton.current?.focus();
                }}
              />
            </div>
          ) : (
            <>
              <h1 className="min-w-0 text-title">
                <button
                  type="button"
                  title="Umbenennen"
                  onClick={() => setEditingTitle(true)}
                  className="block min-h-target min-w-target w-full cursor-text truncate rounded-control text-left -outline-offset-2 transition-colors hover:bg-surface-raised tablet:px-2"
                >
                  {notebook.title}
                </button>
              </h1>
              <NotebookMenu
                title={notebook.title}
                button={menuButton}
                onRename={() => setEditingTitle(true)}
                onClear={chat.entries.length > 0 ? clearing.ask : undefined}
                onDelete={() =>
                  notebookRemoval.ask({
                    ...notebook,
                    sourceCount: files.filter(({ id }) => !isLocal(id)).length,
                  })
                }
              />
            </>
          )}
        </AppHeader>
        <input
          ref={fileInput}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          hidden
          onChange={({ currentTarget }) => {
            void add([...(currentTarget.files ?? [])]);
            // Sonst löst dieselbe Datei beim nächsten Mal nichts aus.
            currentTarget.value = "";
          }}
        />
        <main className="flex min-h-0 flex-1 flex-col gap-2">
          {shown !== "document" && (
            <TabList label="Bereich" className="tablet:hidden tiny:hidden">
              <Tab value="files" icon={<Files />}>
                Dateien
              </Tab>
              <Tab value="chat" icon={<MessageCircle />}>
                Chat
              </Tab>
            </TabList>
          )}
          <div
            className={`grid min-h-0 flex-1 grid-cols-1 gap-2 tablet:grid-cols-2 ${open ? "desktop:grid-cols-[var(--container-rail)_minmax(0,1fr)_minmax(0,1fr)]" : "desktop:grid-cols-[var(--container-rail)_minmax(0,1fr)]"}`}
          >
            <TabArea
              value="files"
              label="Dateien"
              className={`min-h-0 flex-col rounded-panel ${visible("files")} ${shown === "document" ? "" : "tablet:flex"} desktop:flex ${dragging && !full ? "outline-2 outline-accent" : ""}`}
            >
              <FilesPanel
                files={files}
                openId={open?.id}
                full={full}
                add={<AddFiles ref={filesAdd} onClick={pickFiles} />}
                firstAdd={
                  <Button
                    ref={filesAdd}
                    variant="primary"
                    icon={<Plus />}
                    aria-label={ADD}
                    onClick={pickFiles}
                  >
                    Datei
                  </Button>
                }
                onOpen={({ id }) => openFile(id)}
                onRemove={askToRemove}
              />
            </TabArea>
            <TabArea
              value="chat"
              label="Chat"
              className={`${PANEL} ${visible("chat")} tablet:flex`}
            >
              <ChatPanel
                chat={chat}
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
                  // Jede Datei beginnt ohne die gemerkte Seite der vorigen, nach einem Ausflug in die Übersicht neu.
                  key={`${open.id} ${visit}`}
                  file={open}
                  citation={citation}
                  back={
                    from === "chat"
                      ? "Zurück zum Chat"
                      : "Zurück zu den Dateien"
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
        </main>
      </Tabs>
      <ConfirmDialog
        {...removal.dialog}
        // Nach dem Entfernen gibt es den Auslöser nicht mehr.
        finalFocus={() =>
          files.some(({ id }) => id === removal.id) ? true : visibleAdd()
        }
      />
      <ConfirmDialog {...clearing.dialog} finalFocus={menuButton} />
      <ConfirmDialog {...notebookRemoval.dialog} finalFocus={menuButton} />
    </div>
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

  // Next.js wirft ein verlassenes Notebook nicht weg, sondern versteckt es (`<Activity>`): Der Stand bleibt, aber
  // alle Effekte räumen auf, und das PDF ist geschlossen. Wer zurückkommt, braucht deshalb eine neue Ansicht.
  const [visit, setVisit] = useState(0);
  useEffect(() => () => setVisit((before) => before + 1), []);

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
    // Der Router rendert bei „Zurück“ schon vorher, und der Effekt unten gibt die Marke dann dem Eintrag des
    // Notebooks. Bliebe sie dort, führte ein Neuladen in die Übersicht.
    if (history.state?.document)
      history.replaceState({ ...history.state, document: false }, "");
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
    visit,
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
