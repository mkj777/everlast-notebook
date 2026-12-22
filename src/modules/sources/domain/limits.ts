/**
 * Grenzen für ein einzelnes PDF. `maxBytes` steht auch am Bucket `sources`, ein Test vergleicht beide.
 * Die Grenzen pro Nutzer und für die ganze App prüft die Datenbank (Migration `upload_limits`).
 */
export const PDF_LIMITS = {
  maxBytes: 20 * 1024 * 1024,
  maxPages: 300,
  /**
   * Google rechnet nach Text ab, und auf eine Seite passt beliebig viel davon. Dicht bedruckte Seiten haben
   * rund 5.000 Zeichen, das Doppelte ist also Luft.
   */
  maxCharacters: 3_000_000,
};
