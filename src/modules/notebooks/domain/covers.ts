import type { NotebookCover } from "./notebook";

/** Mehr sind auf einer Kachel nicht zu erkennen. */
const SHOWN = 2;

const ORDER = ["ready", "due", "none"];

/** Welche Dateien ein Notebook zeigt: zuerst die mit Bild, sonst in der Reihenfolge, in der sie dazukamen. */
export function pickCovers(
  sources: { id: string; ready: boolean }[],
  drawn: ReadonlySet<string>,
  givenUp: ReadonlySet<string>,
): NotebookCover[] {
  return sources
    .map(({ id, ready }): NotebookCover => ({
      sourceId: id,
      image: !ready
        ? "none"
        : drawn.has(id)
          ? "ready"
          : givenUp.has(id)
            ? "none"
            : "due",
    }))
    .sort((a, b) => ORDER.indexOf(a.image) - ORDER.indexOf(b.image))
    .slice(0, SHOWN);
}
