/** Was das Modell aus einer Datei macht. Es stammt aus fremdem Text und ist nur Material. */
export type Summary = {
  /** Zwei bis drei Sätze. */
  text: string;
  /** Worum es geht, in einer Zeile. */
  topic: string;
};

/** Dazu der Vorschlag für den Titel des Notebooks. Nur der Server braucht ihn. */
export type TitledSummary = Summary & { title: string | null };

export type SummaryState =
  | ({ status: "ready" } & Summary)
  | { status: "running" }
  /** Es gibt keine, und niemand arbeitet daran. Ein Versuch lohnt sich. */
  | { status: "due" }
  /** Gerade gescheitert oder nicht zu lesen. Die Datei funktioniert trotzdem. */
  | { status: "none" };

/** Wie in der Datenbank. Was davon noch stimmt, sagt `currentSummary`. */
export type StoredSummary = {
  state: ({ status: "ready" } & Summary) | { status: "running" | "failed" };
  startedAt: Date;
};

/** Länger als `maxDuration` der Route, die eine Zusammenfassung nachholt. */
const RUNNING_MS = 2 * 60_000;
/** Wer das Notebook neu lädt, soll nicht jedes Mal eine Anfrage auslösen, die wieder scheitert. */
const RETRY_AFTER_MS = 10 * 60_000;

/** Älteres gilt als liegen geblieben, dann darf ein neuer Versuch beginnen. */
export const summaryCutoffs = (now: Date) => ({
  running: new Date(now.getTime() - RUNNING_MS),
  failed: new Date(now.getTime() - RETRY_AFTER_MS),
});

export function currentSummary(
  stored: StoredSummary | undefined,
  now: Date,
): SummaryState {
  if (!stored) return { status: "due" };
  const { state, startedAt } = stored;
  if (state.status === "ready") return state;
  if (startedAt < summaryCutoffs(now)[state.status]) return { status: "due" };
  return { status: state.status === "running" ? "running" : "none" };
}

/** Rund 6.000 Tokens. Damit kostet jede Datei höchstens etwa 0,2 Cent und dauert wenige Sekunden. */
const START = 12_000;
const SAMPLES = 12;
const SAMPLE = 1_000;

/**
 * So viel Text einer Datei liest das Modell. Bei langen Dateien ist es der Anfang mit Titel, Einleitung und
 * Inhaltsverzeichnis, dazu gleichmäßig verteilte Stellen aus dem Rest.
 */
export function excerptOf(text: string): string {
  if (text.length <= START + SAMPLES * SAMPLE) return text;
  const step = (text.length - START) / SAMPLES;
  const samples = Array.from({ length: SAMPLES }, (_, index) => {
    const from = Math.floor(START + index * step);
    return text.slice(from, from + SAMPLE);
  });
  return [text.slice(0, START), ...samples].join("\n[…]\n");
}

const MAX_TEXT = 600;
const MAX_TOPIC = 160;
const MAX_TITLE = 80;

/** Räumt die Antwort des Modells auf. `null`, wenn nichts Brauchbares übrig bleibt. */
export function parseSummary(
  raw: Summary & { title: string },
): TitledSummary | null {
  const text = shorten(raw.text, MAX_TEXT);
  const topic = shorten(raw.topic, MAX_TOPIC);
  const title = shorten(raw.title, MAX_TITLE) || null;
  return text && topic ? { text, topic, title } : null;
}

/** Eine Zeile ohne unsichtbare Zeichen. Zu Langes endet nach einem ganzen Wort. */
function shorten(raw: string, max: number): string {
  const line = raw
    .toWellFormed()
    .normalize("NFC")
    .replace(/\p{Cf}/gu, "")
    .replace(/[\p{C}\s]+/gu, " ")
    .trim();
  if (line.length <= max) return line;
  const cut = line.slice(0, max).toWellFormed();
  return `${cut.replace(/\s+\S*$/, "")} …`;
}
