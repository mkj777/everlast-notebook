/**
 * Das Deckblatt: ein Bild der ersten Seite. So groß, dass es auch auf scharfen Bildschirmen reicht. Von
 * einer sehr langen Seite zeigt es den Anfang. `maxBytes` steht auch in der Migration `covers`.
 */
export const COVER = {
  type: "image/jpeg",
  width: 480,
  maxHeight: 720,
  maxBytes: 64 * 1024,
};

/** So oft versucht es ein Browser, zum Beispiel weil jemand die Seite vorher schließt. */
export const MAX_COVER_ATTEMPTS = 3;

/** Länger braucht kein Browser, siehe `cover-api.ts`. Danach darf es der nächste versuchen. */
export const COVER_ATTEMPT_MS = 60_000;

/** Das Bild kommt aus dem Browser, also kann es alles sein. */
export const isCover = (image: Uint8Array): boolean =>
  image.length <= COVER.maxBytes &&
  image[0] === 0xff &&
  image[1] === 0xd8 &&
  image[2] === 0xff;
