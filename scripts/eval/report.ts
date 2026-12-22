export type Row = {
  id: string;
  kind: string;
  group: string;
  run: number;
  /** „beantwortet“, „abgelehnt“ oder der Fehler. */
  outcome: string;
  ok: boolean;
  /** Alle nötigen Dateien sind belegt. */
  files?: boolean;
  /** Und zwar auf der richtigen Seite. */
  pages?: boolean;
  content?: boolean;
  /** Die Antwort hat die Sprache der Frage. */
  language?: boolean;
  /** Zahlen in der Antwort, die im Beleg daneben nicht stehen. */
  unsupported?: string[];
  cited: string[];
  text: string;
  ms: number;
  usd: number;
};

const median = (list: number[]) =>
  list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;

/** Eine Zeile je Gruppe. „belegt“ zählt nur Fragen mit Antwort in den Dateien, „abgelehnt“ nur die anderen. */
export function summarize(rows: Row[], by: "group" | "kind") {
  const groups = [...Map.groupBy(rows, (row) => row[by])];
  return [...groups, ["alle", rows] as const].map(([name, all]) => {
    const missing = (row: Row) => /fehlt|fremd/.test(row.kind);
    const answerable = all.filter((row) => !missing(row));
    const share = (list: Row[], test: (row: Row) => boolean | undefined) =>
      list.length ? `${list.filter(test).length}/${list.length}` : "–";
    return {
      [by === "group" ? "Dateien" : "Art"]: name,
      "alle Dateien belegt": share(answerable, (row) => row.files),
      "richtige Seite": share(answerable, (row) => row.pages),
      "Inhalt richtig": share(answerable, (row) => row.content),
      "alles richtig": share(answerable, (row) => row.ok),
      "zu Recht abgelehnt": share(all.filter(missing), (row) => row.ok),
      "Zahl ohne Beleg": all.filter((row) => row.unsupported?.length).length,
      "Median s": (median(all.map(({ ms }) => ms)) / 1000).toFixed(1),
      "Cent pro Frage": (
        (all.reduce((sum, { usd }) => sum + usd, 0) / all.length) *
        100
      ).toFixed(2),
    };
  });
}

export const markdown = (rows: Record<string, unknown>[]) => {
  const keys = Object.keys(rows[0] ?? {});
  return [
    keys,
    keys.map(() => "---"),
    ...rows.map((row) => keys.map((key) => row[key])),
  ]
    .map((line) => `| ${line.join(" | ")} |`)
    .join("\n");
};
