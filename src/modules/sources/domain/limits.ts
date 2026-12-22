/**
 * Grenzen für ein einzelnes PDF. `maxBytes` steht auch am Bucket `sources`, ein Test vergleicht beide.
 * Die Grenzen pro Nutzer und für die ganze App prüft die Datenbank (Migration `upload_limits`).
 */
export const PDF_LIMITS = {
  maxBytes: 20 * 1024 * 1024,
  maxPages: 300,
  /** Google rechnet nach Textmenge ab. Dicht bedruckte Seiten haben rund 5.000 Zeichen. */
  maxChars: 3_000_000,
};
