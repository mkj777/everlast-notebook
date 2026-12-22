import type {
  SearchIndex,
  SearchIndexError,
} from "../application/search-index";

/** Suchindex im Arbeitsspeicher für Tests, ohne Schlüssel und Netz. */
export class FakeSearchIndex implements SearchIndex {
  /** Store, darin Dokument und die Quelle, zu der es gehört. */
  readonly stores = new Map<string, Map<string, string>>();
  /** Ist er gesetzt, scheitert jeder Import damit. */
  importError?: SearchIndexError;

  async createStore() {
    const name = `fileSearchStores/fake-${crypto.randomUUID()}`;
    this.stores.set(name, new Map());
    return name;
  }

  async importPdf({ store, sourceId }: { store: string; sourceId: string }) {
    if (this.importError) throw this.importError;
    const name = `${store}/documents/${crypto.randomUUID()}`;
    // Ein Store von vor dem Neustart des Servers ist hier unbekannt.
    const documents = this.stores.get(store) ?? new Map<string, string>();
    this.stores.set(store, documents.set(name, sourceId));
    return name;
  }

  async findDocuments(store: string, sourceId: string) {
    const documents = this.stores.get(store) ?? new Map<string, string>();
    return [...documents]
      .filter(([, source]) => source === sourceId)
      .map(([name]) => name);
  }

  async deleteDocument(name: string) {
    for (const documents of this.stores.values()) documents.delete(name);
  }

  async deleteStore(name: string) {
    this.stores.delete(name);
  }
}
