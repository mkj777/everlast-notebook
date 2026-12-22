/**
 * Macht aus dem Dateinamen des Nutzers einen, den man anzeigen kann. HTML darin bleibt stehen, denn React
 * gibt es als Text aus. Unsichtbare Zeichen fallen weg: Manche drehen die Schreibrichtung um, und aus
 * „gpj.pdf“ würde „fdp.jpg“.
 */
export function cleanFilename(name: string): string {
  const visible = name
    .normalize("NFC")
    .replace(/[\p{C}\s]+/gu, " ")
    .trim();
  // Zeichen zählen wie die Datenbank, also Codepoints statt UTF-16.
  return [...visible].slice(0, 255).join("").trim() || "Unbenannt.pdf";
}
