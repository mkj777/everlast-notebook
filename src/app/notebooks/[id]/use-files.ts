import { useCallback, useEffect, useRef, useState } from "react";
import { PDF_LIMITS } from "@/modules/sources/domain/limits";
import { hasPdfSignature } from "@/modules/sources/domain/pdf-signature";
import type { Source } from "@/modules/sources/domain/source";
import { ensureCover, isKeptForCover, keepForCover } from "../cover-api";
import {
  isBusy,
  isSummarizing,
  type FileEntry,
  type FileProblem,
} from "./file-entry";
import {
  announce,
  deleteSource,
  fetchSources,
  reportAborted,
  requestSummary,
  sendFile,
  startProcessing,
} from "./source-api";

const POLL_MS = 2_000;
const PARALLEL_UPLOADS = 3;
const MAX_START_WAIT_MS = 30_000;

/** Die Dateien eines Notebooks: hochladen, ihren Status verfolgen, wiederholen und entfernen. */
export function useFiles(notebookId: string, initial: Source[]) {
  const [sources, setSources] = useState(initial);
  /** Dateien, die der Server noch nicht kennt oder abgelehnt hat. Beim Neuladen sind sie weg. */
  const [local, setLocal] = useState<FileEntry[]>([]);
  /** Wartende und laufende Uploads, nach der ID ihrer Kachel. */
  const uploads = useRef(new Map<string, AbortController>());
  /** Quellen, deren Datei gerade unterwegs ist. */
  const sending = useRef(new Set<string>());

  // Eine Antwort, die vor der letzten Änderung hier losging, ist veraltet und zählt nicht.
  const revision = useRef(0);
  const change = useCallback((update: (all: Source[]) => Source[]) => {
    revision.current++;
    setSources(update);
  }, []);
  const setState = (id: string, state: Source["state"]) =>
    change((all) =>
      all.map((source) => (source.id === id ? { ...source, state } : source)),
    );

  /** Quellen, für die dieser Tab eine Zusammenfassung angefordert hat, und ob die Anfrage durch ist. */
  const requested = useRef(new Map<string, "sent" | "answered">());
  useEffect(() => {
    // Eine nach der anderen, die älteste zuerst: Von ihr bekommt ein Notebook ohne Namen seinen Titel.
    if (sources.some(({ summary }) => summary.status === "running")) return;
    const due = sources.find(
      ({ id, state, summary }) =>
        state.status === "ready" &&
        summary.status === "due" &&
        !requested.current.has(id),
    );
    if (!due) return;
    requested.current.set(due.id, "sent");
    void requestSummary(due.id)
      .catch((error: unknown) =>
        console.error("Zusammenfassung nicht angefordert", error),
      )
      .then(() => {
        requested.current.set(due.id, "answered");
        change((all) =>
          all.map((source) =>
            source.id === due.id
              ? { ...source, summary: { status: "running" } }
              : source,
          ),
        );
      });
  }, [sources, change]);

  // Erst wenn der Server die Datei geprüft hat. Wer vorher zur Übersicht wechselt, bekommt das Bild dort.
  useEffect(() => {
    for (const { id, state } of sources)
      if (state.status === "ready" && isKeptForCover(id)) void ensureCover(id);
  }, [sources]);

  const polling = sources.some((file) => isBusy(file) || isSummarizing(file));
  useEffect(() => {
    if (!polling) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const poll = async () => {
      const seen = revision.current;
      const latest = await fetchSources(notebookId).catch(() => null);
      if (stopped) return;
      if (latest && seen === revision.current)
        setSources(
          latest.map((source) =>
            // Der Server hat nicht angefangen. Bis zum nächsten Laden der Seite bleibt es dabei.
            source.summary.status === "due" &&
            requested.current.get(source.id) === "answered"
              ? { ...source, summary: { status: "none" } }
              : source,
          ),
        );
      timer = setTimeout(poll, POLL_MS);
    };
    timer = setTimeout(poll, POLL_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [polling, notebookId]);

  // Geht die Seite zu, erfährt der Server gleich, dass der Rest der Datei nicht mehr kommt.
  useEffect(() => {
    const abortAll = () => {
      for (const upload of uploads.current.values()) upload.abort();
      for (const id of sending.current) reportAborted(id);
    };
    window.addEventListener("pagehide", abortAll);
    return () => window.removeEventListener("pagehide", abortAll);
  }, []);

  /**
   * Die Datei ist ganz angekommen, ein Fehler beim Start ist also kein abgebrochener Upload. Der Start wird
   * wiederholt, bis der Server die Quelle nicht mehr als `uploading` führt.
   */
  async function startUploaded(id: string) {
    for (let wait = POLL_MS; ; wait = Math.min(wait * 2, MAX_START_WAIT_MS)) {
      try {
        await startProcessing(id);
        return setState(id, { status: "processing" });
      } catch (error) {
        console.error("Verarbeitung nicht gestartet", error);
      }
      // Ging nur die Antwort verloren oder ist die Quelle gelöscht, weiß es der Server.
      const latest = await fetchSources(notebookId).catch(() => null);
      const known = latest?.find((source) => source.id === id);
      if (latest && known?.state.status !== "uploading")
        return change((all) =>
          all.flatMap((source) =>
            source.id !== id ? [source] : known ? [known] : [],
          ),
        );
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }

  async function upload(entry: FileEntry, file: File) {
    const controller = uploads.current.get(entry.id);
    // Schon wieder entfernt, bevor er an der Reihe war.
    if (!controller) return;
    const refuse = (error: FileProblem) =>
      setLocal((all) =>
        all.map((item) =>
          item.id === entry.id
            ? { ...item, state: { status: "failed", error } }
            : item,
        ),
      );
    let source: Source | undefined;
    try {
      if (file.size > PDF_LIMITS.maxBytes) return refuse("too_large");
      // Einen Ordner kann der Browser nicht lesen, auch das ist kein PDF.
      if (!(await hasPdfSignature(file).catch(() => false)))
        return refuse("not_pdf");

      const announced = await announce(notebookId, file);
      if ("refused" in announced)
        return refuse(announced.refused ?? "not_sent");
      const { uploadUrl } = announced;
      source = announced.source;
      if (controller.signal.aborted) {
        await deleteSource(source.id);
        return;
      }
      const announcedSource = source;
      uploads.current.delete(entry.id);
      uploads.current.set(source.id, controller);
      setLocal((all) => all.filter(({ id }) => id !== entry.id));
      // Eine Abfrage kann die neue Quelle schon gebracht haben.
      change((all) => [
        ...all.filter(({ id }) => id !== announcedSource.id),
        announcedSource,
      ]);

      sending.current.add(source.id);
      await sendFile(uploadUrl, file, controller.signal);
      sending.current.delete(source.id);
      keepForCover(source.id, file);
      // Ohne `await`: Wiederholungen halten die nächsten Uploads nicht auf.
      void startUploaded(source.id);
    } catch (error) {
      console.error("Upload gescheitert", error);
      if (!source) return refuse("not_sent");
      reportAborted(source.id);
      setState(source.id, { status: "failed", error: "upload_aborted" });
    } finally {
      uploads.current.delete(entry.id);
      if (source) {
        uploads.current.delete(source.id);
        sending.current.delete(source.id);
      }
    }
  }

  return {
    files: [...sources, ...local] as FileEntry[],

    async add(files: File[]) {
      const queue = files.map((file) => {
        const entry: FileEntry = {
          id: crypto.randomUUID(),
          filename: file.name,
          pageCount: null,
          state: { status: "uploading" },
          summary: { status: "none" },
        };
        uploads.current.set(entry.id, new AbortController());
        return { entry, file };
      });
      // Vorab, denn React ruft die Funktion erst auf, wenn die Schlange schon kürzer ist.
      const entries = queue.map(({ entry }) => entry);
      setLocal((all) => [...all, ...entries]);
      const work = async () => {
        for (let next = queue.shift(); next; next = queue.shift())
          await upload(next.entry, next.file);
      };
      await Promise.all(Array.from({ length: PARALLEL_UPLOADS }, work));
    },

    /** Eine Datei, die nicht beim Server liegt. Dabei geht nichts verloren. */
    isLocal: (id: string) => local.some((entry) => entry.id === id),

    /** `false`, wenn es nicht geklappt hat. Dann ist die Datei noch da. */
    async remove(id: string): Promise<boolean> {
      const running = uploads.current.get(id);
      if (local.some((entry) => entry.id === id)) {
        running?.abort();
        uploads.current.delete(id);
        setLocal((all) => all.filter((entry) => entry.id !== id));
        return true;
      }
      if (!(await deleteSource(id).catch(() => false))) return false;
      running?.abort();
      change((all) => all.filter((source) => source.id !== id));
      return true;
    },

    async retry(id: string) {
      // Kommt der Aufruf nicht an, zeigt die nächste Abfrage wieder den Fehler.
      setState(id, { status: "processing" });
      await startProcessing(id).then(
        // Eine Abfrage kann dazwischen noch den alten Fehler gebracht haben.
        () => setState(id, { status: "processing" }),
        () => {},
      );
    },
  };
}
