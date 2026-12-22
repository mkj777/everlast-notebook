export type Notebook = { id: string; title: string };

/** Eine Datei in der Übersicht, zu sehen als Bild ihrer ersten Seite oder als Icon. */
export type NotebookCover = {
  sourceId: string;
  /** `due`: Das Bild fehlt, lässt sich aber zeichnen. `none`: Die Datei ist nicht bereit oder ließ sich nie zeichnen. */
  image: "ready" | "due" | "none";
};

export type NotebookSummary = Notebook & {
  sourceCount: number;
  /** Wann der Nutzer das Notebook zuletzt benutzt hat: umbenannt, eine Datei hinzugefügt oder gefragt. */
  usedAt: Date;
  lastQuestion: string | null;
  covers: NotebookCover[];
};
