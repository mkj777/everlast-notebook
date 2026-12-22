/** Was über eine Datei bekannt ist, ohne sie zu durchsuchen. */
export type KnownFile = {
  filename: string;
  /** Fehlt, solange es keine Zusammenfassung gibt. */
  summary?: { text: string; topic: string };
};

/** Bis hierhin geht zu jeder Datei die ganze Zusammenfassung mit, darüber nur ihr Thema. */
const DETAILED = 5;
const MAX_LENGTH = 6_000;
const MAX_FILENAME = 100;

/**
 * Eine Zeile pro Datei. Damit weiß das Modell vor der Suche, was im Notebook liegt und was mit „daran“ gemeint
 * ist. Die Länge ist begrenzt, denn der Überblick geht bei jeder Frage mit.
 */
export function overviewOf(files: KnownFile[]): string {
  const lines: string[] = [];
  let length = 0;
  for (const { filename, summary } of files) {
    const about = files.length > DETAILED ? summary?.topic : summary?.text;
    const name = [...filename].slice(0, MAX_FILENAME).join("");
    const line = `- ${name}${about ? `: ${about}` : ""}`;
    length += line.length + 1;
    if (length > MAX_LENGTH) {
      lines.push(`- und ${files.length - lines.length} weitere Dateien`);
      break;
    }
    lines.push(line);
  }
  return lines.join("\n");
}
