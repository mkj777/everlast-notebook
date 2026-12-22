export interface IconRule {
  name: string;
  meaning: string;
  text: string;
}

/** Liest die Tabelle der Icons aus docs/design-system.md. Musterseite und Abgleich-Test nutzen dieselben Daten. */
export function parseIconDoc(markdown: string): IconRule[] {
  const section = /^## Icons\r?\n(.*?)^## /ms.exec(markdown)?.[1] ?? "";
  return [...section.matchAll(/^\| `(\w+)` \| (.+?) \| (.+?) \|\r?$/gm)].map(
    ([, name = "", meaning = "", text = ""]) => ({ name, meaning, text }),
  );
}
