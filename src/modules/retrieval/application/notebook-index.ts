import type { SearchIndex } from "./search-index";

/** Merkt sich, welcher Store zu welchem Notebook gehört. */
export interface NotebookStores {
  find(notebookId: string): Promise<string | null>;
  /**
   * Trägt den Store ein, wenn das Notebook noch keinen hat, und gibt den gültigen zurück. `null`, wenn es
   * das Notebook nicht mehr gibt.
   */
  claim(notebookId: string, store: string): Promise<string | null>;
}

/** Ein Store pro Notebook, damit eine Suche nie Stellen aus einem fremden finden kann (ADR 001). */
export class NotebookIndex {
  constructor(
    private readonly index: SearchIndex,
    private readonly stores: NotebookStores,
  ) {}

  /** Gibt den Namen des Dokuments zurück. */
  async add(input: {
    notebookId: string;
    sourceId: string;
    pdf: Blob;
  }): Promise<string> {
    const { sourceId, pdf } = input;
    const known = await this.stores.find(input.notebookId);
    // Ein früherer Versuch kann nach seinem Zeitlimit doch noch angekommen sein.
    if (known) await this.deleteDocumentsOf(known, sourceId);
    const store = known ?? (await this.createStore(input.notebookId));
    return this.index.importPdf({ store, sourceId, pdf });
  }

  async remove(source: {
    notebookId: string;
    sourceId: string;
    document: string | null;
  }): Promise<void> {
    if (source.document) return this.index.deleteDocument(source.document);
    const store = await this.stores.find(source.notebookId);
    if (store) await this.deleteDocumentsOf(store, source.sourceId);
  }

  async removeNotebook(notebookId: string): Promise<void> {
    const store = await this.stores.find(notebookId);
    if (store) await this.index.deleteStore(store);
  }

  /** Für ein Notebook, das es nicht mehr gibt. Fehlt der Store schon, stört das nicht. */
  removeStore(store: string): Promise<void> {
    return this.index.deleteStore(store);
  }

  /** Bei zwei ersten Uploads zugleich legt jeder einen Store an. Der zweite räumt seinen wieder weg. */
  private async createStore(notebookId: string): Promise<string> {
    const created = await this.index.createStore();
    const store = await this.stores.claim(notebookId, created);
    if (store !== created) await this.index.deleteStore(created);
    if (!store) throw new Error(`Notebook ${notebookId} gibt es nicht mehr`);
    return store;
  }

  private async deleteDocumentsOf(store: string, sourceId: string) {
    for (const name of await this.index.findDocuments(store, sourceId))
      await this.index.deleteDocument(name);
  }
}
