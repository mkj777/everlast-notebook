import type { UploadRefusal } from "@/modules/sources/application/ports";
import { MAX_FILES, PDF_LIMITS } from "@/modules/sources/domain/limits";
import type {
  Source,
  SourceError,
  SourceState,
} from "@/modules/sources/domain/source";

export type FileProblem =
  | SourceError
  | UploadRefusal
  /** Der Server war nicht zu erreichen oder hat unerwartet geantwortet. */
  | "not_sent";

/** Eine Kachel: eine Quelle vom Server oder eine Datei, die dort noch nicht oder nie ankam. */
export type FileEntry = Omit<Source, "state"> & {
  state:
    | Exclude<SourceState, { status: "failed" }>
    | { status: "failed"; error: FileProblem };
};

export const isBusy = ({ state }: FileEntry) =>
  state.status === "uploading" || state.status === "processing";

/** Die Datei ist bereit, ihre Zusammenfassung kommt noch. */
export const isSummarizing = ({ state, summary }: FileEntry) =>
  state.status === "ready" &&
  (summary.status === "running" || summary.status === "due");

/** Ohne Endung, das Format steht auf dem Icon. */
export const displayName = ({ filename }: FileEntry) =>
  filename.replace(/\.pdf$/i, "") || filename;

export function describe({ state, pageCount }: FileEntry): string {
  switch (state.status) {
    case "uploading":
      return "Wird hochgeladen";
    case "processing":
      return "Wird verarbeitet";
    case "ready":
      return `PDF, ${pageCount} ${pageCount === 1 ? "Seite" : "Seiten"}`;
    case "failed":
      return PROBLEMS[state.error].short;
  }
}

const MAX_MB = PDF_LIMITS.maxBytes / 1024 / 1024;

/** Auf der Kachel steht `short`. Geöffnet sagt die Datei, was los ist und was hilft. */
export const PROBLEMS: Record<
  FileProblem,
  { short: string; title: string; help: string }
> = {
  not_pdf: {
    short: "Kein PDF",
    title: "Diese Datei ist kein PDF",
    help: "Speichere sie in ihrem Programm als PDF und lade das hoch. Die Endung zu ändern reicht nicht.",
  },
  damaged: {
    short: "Datei beschädigt",
    title: "Diese Datei ist beschädigt",
    help: "Öffne sie auf deinem Gerät und speichere sie neu als PDF. Klappt das nicht, besorge dir eine neue Kopie.",
  },
  password_protected: {
    short: "Mit Passwort geschützt",
    title: "Diese Datei ist mit einem Passwort geschützt",
    help: "Speichere eine Kopie ohne Passwort und lade sie hoch.",
  },
  no_text: {
    short: "Kein lesbarer Text",
    title: "Diese Datei enthält keinen lesbaren Text",
    help: "Wahrscheinlich ist es ein Scan. Texterkennung (OCR) wird nicht unterstützt. Lade eine Fassung hoch, in der sich Text markieren lässt.",
  },
  too_large: {
    short: `Größer als ${MAX_MB} MB`,
    title: `Diese Datei ist größer als ${MAX_MB} MB`,
    help: "Verkleinere die Bilder darin oder teile sie in mehrere PDFs auf.",
  },
  too_many_pages: {
    short: `Mehr als ${PDF_LIMITS.maxPages} Seiten`,
    title: `Diese Datei hat mehr als ${PDF_LIMITS.maxPages} Seiten`,
    help: "Teile sie in mehrere PDFs auf und lade nur hoch, was du brauchst.",
  },
  too_complex: {
    short: "Zu aufwendig",
    title: "Diese Datei ist zu aufwendig zum Lesen",
    help: "Drucke sie auf deinem Gerät als neues PDF und lade das hoch.",
  },
  upload_aborted: {
    short: "Hochladen abgebrochen",
    title: "Das Hochladen wurde abgebrochen",
    help: "Die Datei kam nicht vollständig an. Entferne sie und füge sie noch einmal hinzu.",
  },
  interrupted: {
    short: "Verarbeitung abgebrochen",
    title: "Die Verarbeitung wurde abgebrochen",
    help: "An der Datei liegt es nicht. Versuch es erneut.",
  },
  import_limit: {
    short: "Kontingent aufgebraucht",
    title: "Das Kontingent für die Suche ist gerade aufgebraucht",
    help: "An der Datei liegt es nicht. Versuch es in ein paar Minuten erneut.",
  },
  import_unavailable: {
    short: "KI nicht verfügbar",
    title: "Die KI ist gerade nicht verfügbar",
    help: "An der Datei liegt es nicht. Sie bleibt hier, versuch es später noch einmal.",
  },
  import_full: {
    short: "Kein Platz mehr",
    title: "Für diese Datei ist gerade kein Platz",
    help: "Entferne Dateien, die du nicht mehr brauchst, und füge sie dann noch einmal hinzu.",
  },
  import_timeout: {
    short: "Hat zu lange gedauert",
    title: "Die Verarbeitung hat zu lange gedauert",
    help: "Versuch es erneut. Dauert es wieder zu lange, teile die Datei auf.",
  },
  import_failed: {
    short: "Verarbeitung fehlgeschlagen",
    title: "Die Datei ließ sich nicht für die Suche aufbereiten",
    help: "Meistens ist das vorübergehend. Versuch es erneut.",
  },
  not_sent: {
    short: "Nicht hochgeladen",
    title: "Die Datei ließ sich nicht hochladen",
    help: "Prüfe deine Verbindung und füge die Datei noch einmal hinzu.",
  },
  notebook_not_found: {
    short: "Nicht hochgeladen",
    title: "Dieses Notebook gibt es nicht mehr",
    help: "Es wurde inzwischen gelöscht. Öffne ein anderes Notebook.",
  },
  too_many_uploads: {
    short: "Zu viele Uploads",
    title: "Du hast gerade sehr viele Dateien hochgeladen",
    help: "Füge die Datei in einer Stunde noch einmal hinzu.",
  },
  notebook_full: {
    short: `Mehr als ${MAX_FILES} Dateien`,
    title: `In ein Notebook passen höchstens ${MAX_FILES} Dateien`,
    help: "Entferne Dateien, die du nicht mehr brauchst, auch fehlgeschlagene, oder lege ein neues Notebook an.",
  },
  user_storage_full: {
    short: "Kein Platz mehr",
    title: "Dein Speicherplatz ist voll",
    help: "Alle deine Notebooks zusammen dürfen 300 MB haben. Entferne Dateien, die du nicht mehr brauchst, auch fehlgeschlagene.",
  },
  app_storage_full: {
    short: "Kein Platz mehr",
    title: "Der Speicherplatz der App ist voll",
    help: "Das liegt nicht an dir. Versuch es später noch einmal.",
  },
};
