export type SearchIndexFailure =
  /** Kontingent oder Speicher beim Anbieter ist erschöpft. */
  | "limit"
  /** Guthaben oder Ausgabenlimit beim Anbieter ist aufgebraucht. Das ändert nur der Betreiber. */
  | "unavailable"
  | "timeout"
  | "failed";

export class SearchIndexError extends Error {
  constructor(
    readonly failure: SearchIndexFailure,
    options?: ErrorOptions,
  ) {
    super(`Suchindex: ${failure}`, options);
  }
}

/** Der Suchindex beim Anbieter. Alle Methoden werfen bei Fehlern `SearchIndexError`. */
export interface SearchIndex {
  /** Legt einen leeren Store an und gibt seinen Namen zurück. */
  createStore(): Promise<string>;
  /**
   * Kehrt erst zurück, wenn das PDF durchsuchbar ist, und gibt den Namen des Dokuments zurück. `sourceId`
   * steht danach an jedem Zitat und ist der einzige Weg von dort zur Quelle.
   */
  importPdf(input: {
    store: string;
    sourceId: string;
    pdf: Blob;
  }): Promise<string>;
  /** Namen aller Dokumente einer Quelle, auch aus einem Import, dessen Ende niemand abgewartet hat. */
  findDocuments(store: string, sourceId: string): Promise<string[]>;
  /** Was schon fehlt, stört beim Löschen nicht. */
  deleteDocument(name: string): Promise<void>;
  deleteStore(name: string): Promise<void>;
}
