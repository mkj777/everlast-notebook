import { useState } from "react";
import type { Format } from "@/components/file-icon";

export type SourceFile = {
  id: string;
  name: string;
  format: Format;
  /** Format und Umfang, oder was gerade mit der Datei los ist. */
  info: string;
  state?: "busy" | "failed";
};

export type Exchange = {
  question: string;
  /** Text und Nummern von Zitaten im Wechsel. */
  answer: (string | number)[] | "busy" | "none";
};

const FILES: SourceFile[] = [
  {
    id: "law",
    name: "Arbeitszeitgesetz",
    format: "PDF",
    info: "PDF, 14 Seiten",
  },
  { id: "team", name: "Regeln im Team", format: "MD", info: "Markdown" },
  { id: "contract", name: "Tarifvertrag 2026", format: "DOCX", info: "Word" },
  {
    id: "flexitime",
    name: "Gleitzeit",
    format: "TXT",
    info: "Wird verarbeitet",
    state: "busy",
  },
  {
    id: "notice",
    name: "Aushang",
    format: "PDF",
    info: "Kein lesbarer Text",
    state: "failed",
  },
];

export const CITATIONS: Record<
  number,
  { file: string; page?: number; text: string }
> = {
  1: {
    file: "law",
    page: 3,
    text: "Ruhepausen von mindestens 30 Minuten bei einer Arbeitszeit von mehr als sechs bis zu neun Stunden",
  },
  2: {
    file: "law",
    page: 3,
    text: "in Zeitabschnitte von jeweils mindestens 15 Minuten aufgeteilt werden.",
  },
  3: {
    file: "law",
    page: 3,
    text: "45 Minuten bei einer Arbeitszeit von mehr als neun Stunden",
  },
  4: { file: "team", text: "Mittags machen alle eine Stunde Pause." },
};

const EXCHANGES: Exchange[] = [
  {
    question: "Wie lang muss die Pause bei acht Stunden sein?",
    answer: [
      "Mindestens 30 Minuten.",
      1,
      " Du darfst sie aufteilen, in Abschnitte von mindestens 15 Minuten.",
      2,
    ],
  },
  {
    question: "Und bei zehn?",
    answer: [
      "45 Minuten, sobald es mehr als neun Stunden sind.",
      3,
      " In deinem Team ist es immer eine Stunde.",
      4,
    ],
  },
];

/** Beispieldaten und nachgestelltes Verhalten. Nichts davon ist Code der App. */
export function useWorkspace() {
  const [files, setFiles] = useState(FILES);
  const [exchanges, setExchanges] = useState(EXCHANGES);
  // Leere Datei: kein Dokument offen. Zitat 0: Dokument ohne Zitat offen.
  const [open, setOpen] = useState({ file: "law", citation: 1 });

  return {
    files,
    exchanges,
    ready: files.filter(({ state }) => !state).length,
    file: files.find(({ id }) => id === open.file),
    citation: open.citation,

    openFile: (file: string) => setOpen({ file, citation: 0 }),
    openCitation: (number: number) =>
      setOpen({ file: CITATIONS[number]?.file ?? "", citation: number }),
    close: () => setOpen({ file: "", citation: 0 }),

    remove: (id: string) => {
      setFiles((all) => all.filter((file) => file.id !== id));
      if (open.file === id) setOpen({ file: "", citation: 0 });
    },
    add: () => {
      const id = crypto.randomUUID();
      setFiles((all) => [
        ...all,
        {
          id,
          name: "Neue Notiz",
          format: "MD",
          info: "Wird verarbeitet",
          state: "busy",
        },
      ]);
      setTimeout(
        () =>
          setFiles((all) =>
            all.map((file) =>
              file.id === id
                ? { ...file, info: "Markdown", state: undefined }
                : file,
            ),
          ),
        2500,
      );
    },
    ask: (question: string) => {
      setExchanges((all) => [...all, { question, answer: "busy" }]);
      setTimeout(
        () =>
          setExchanges((all) =>
            all.map((item) =>
              item.answer === "busy" ? { ...item, answer: "none" } : item,
            ),
          ),
        2000,
      );
    },
  };
}

export type Workspace = ReturnType<typeof useWorkspace>;
