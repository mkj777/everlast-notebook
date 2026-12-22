export const DEFAULT_TITLE = "Unbenanntes Notebook";
export const MAX_TITLE_LENGTH = 120;

export type TitleError = "empty" | "too_long";

/**
 * Prüft einen Titel und gibt ihn so zurück, wie er gespeichert wird. HTML bleibt stehen, denn React gibt es
 * als Text aus. Unsichtbare Zeichen fallen weg, sonst sähe ein Titel daraus leer aus. Nur das Zeichen, das
 * Emojis verbindet (U+200D), bleibt.
 */
export function parseTitle(
  raw: string,
): { title: string } | { error: TitleError } {
  const title = raw
    .normalize("NFC")
    .replace(/(?!\u200d)\p{Cf}/gu, "")
    .replace(/(?:(?!\u200d)[\p{C}\s])+/gu, " ")
    .trim();
  if (!/[^\p{C}\s]/u.test(title)) return { error: "empty" };
  // Zeichen zählen wie die Datenbank, also Codepoints statt UTF-16.
  if ([...title].length > MAX_TITLE_LENGTH) return { error: "too_long" };
  return { title };
}
