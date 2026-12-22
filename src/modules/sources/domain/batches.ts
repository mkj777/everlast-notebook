/** Teilt eine Liste in Pakete zu je `size` Einträgen. Kein Eintrag geht verloren, das letzte Paket darf kleiner sein. */
export function splitIntoBatches<T>(items: readonly T[], size: number): T[][] {
  const batches: T[][] = [];
  for (let start = 0; start + size <= items.length; start += size) {
    batches.push(items.slice(start, start + size));
  }
  return batches;
}
