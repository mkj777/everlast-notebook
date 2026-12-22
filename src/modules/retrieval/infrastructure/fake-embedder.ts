import type { Embedder, RetrievalError } from "../application/ports";
import { DIMENSIONS } from "./gemini-embedder";

/** Ohne Schlüssel und Netz: Texte mit gemeinsamen Wörtern liegen nah beieinander. */
export class FakeEmbedder implements Embedder {
  /** Ist er gesetzt, scheitert jede Anfrage damit. */
  error?: RetrievalError;

  async embedPassages(_filename: string, texts: string[]) {
    return this.embedQuestions(texts);
  }

  async embedQuestions(texts: string[]) {
    if (this.error) throw this.error;
    return texts.map((text) => {
      // Nie der Nullvektor, zu ihm gibt es keinen Abstand.
      const vector = Array<number>(DIMENSIONS).fill(0.001);
      for (const word of text.toLowerCase().match(/[\p{L}\d]+/gu) ?? []) {
        let hash = 0;
        for (const char of word) hash = (hash * 31 + char.codePointAt(0)!) | 0;
        vector[Math.abs(hash) % DIMENSIONS]! += 1;
      }
      return vector;
    });
  }
}
