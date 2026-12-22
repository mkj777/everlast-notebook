/** Ein PDF mit einer Seite, so wie es ein Nutzer hochladen könnte. */
export function pdf(text: string): Blob {
  const lines = text
    .match(/.{1,90}(\s|$)/g)!
    .map((line) => `(${line.trim().replace(/[\\()]/g, "\\$&")}) Tj T*`);
  const content = `BT /F 11 Tf 14 TL 60 780 Td\n${lines.join("\n")}\nET`;
  const objects = [
    "<</Type/Catalog/Pages 2 0 R>>",
    "<</Type/Pages/Count 1/Kids[3 0 R]>>",
    "<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F 5 0 R>>>>>>",
    `<</Length ${content.length}>>\nstream\n${content}\nendstream`,
    "<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>",
  ];
  const body = objects.map((o, i) => `${i + 1} 0 obj\n${o}\nendobj\n`).join("");
  const file = `%PDF-1.7\n${body}trailer\n<</Root 1 0 R>>\n%%EOF`;
  // Latin-1 wie im PDF angegeben, ein Zeichen ist ein Byte.
  return new Blob([Buffer.from(file, "latin1")], { type: "application/pdf" });
}
