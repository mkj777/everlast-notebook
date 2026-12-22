export type Notebook = { id: string; title: string };

export type NotebookSummary = Notebook & {
  sourceCount: number;
  changedAt: Date;
};
