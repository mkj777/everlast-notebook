/** Kosinus-Abstand wie `<=>` in pgvector: 0 heißt gleiche Bedeutung, 1 keine Ähnlichkeit. */
export function distanceBetween(a: number[], b: number[]): number {
  let dot = 0;
  let lengthA = 0;
  let lengthB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    lengthA += a[i]! ** 2;
    lengthB += b[i]! ** 2;
  }
  return 1 - dot / Math.sqrt(lengthA * lengthB);
}
