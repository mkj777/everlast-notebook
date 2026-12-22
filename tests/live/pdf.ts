/** Zeichen, die WinAnsi an anderer Stelle hat als Latin-1. */
const WIN_ANSI: Record<string, string> = {
  "€": "\x80",
  "…": "\x85",
  "„": "\x84",
  "’": "\x92",
  "“": "\x93",
  "”": "\x94",
  "•": "\x95",
  "–": "\x96",
};

/** Ein PDF, so wie es ein Nutzer hochladen könnte. Jeder Text ist eine Seite. */
export function pdf(...pages: string[]): Blob {
  const objects = [
    "<</Type/Catalog/Pages 2 0 R>>",
    `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${4 + i * 2} 0 R`).join(" ")}]>>`,
    "<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>",
    ...pages.flatMap((text, i) => {
      const content = `BT /F 11 Tf 14 TL 60 780 Td\n${linesOf(text).join("\n")}\nET`;
      return [
        `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents ${5 + i * 2} 0 R/Resources<</Font<</F 3 0 R>>>>>>`,
        `<</Length ${content.length}>>\nstream\n${content}\nendstream`,
      ];
    }),
  ];
  const body = objects.map((o, i) => `${i + 1} 0 obj\n${o}\nendobj\n`).join("");
  const file = `%PDF-1.7\n${body}trailer\n<</Root 1 0 R>>\n%%EOF`;
  // Ein Zeichen ist ein Byte.
  return new Blob([Buffer.from(file, "latin1")], { type: "application/pdf" });
}

const linesOf = (text: string) =>
  text
    .replace(/[€…„’“”•–]/g, (char) => WIN_ANSI[char]!)
    .match(/.{1,90}(\s|$)/g)!
    .map((line) => `(${line.trim().replace(/[\\()]/g, "\\$&")}) Tj T*`);
