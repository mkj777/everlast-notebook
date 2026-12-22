import type { Page } from "@playwright/test";
import { Problem } from "./access.ts";
import {
  ask,
  clearChat,
  createNotebook,
  listNotebooks,
  openNotebook,
  readExchanges,
  readSources,
  runSignedIn,
  upload,
  type Step,
} from "./app.ts";
import { nextStep, readSample, type Sample } from "./sample.ts";

// Legt das Beispiel-Notebook im angemeldeten Konto an: pnpm demo:fill
// Der Verlauf entsteht über die laufende App mit dem echten Modell. Ein zweiter Lauf ergänzt nur, was fehlt.

/** So oft beginnt der Verlauf von vorn, wenn eine Antwort scheitert oder nicht zeigt, was sie soll. */
const MAX_RESTARTS = 2;
const PAUSE_MS = 10_000;

export async function fill(page: Page, step: Step, sample: Sample) {
  const { title, pdf, questions } = sample;
  const existing = (await step("Notebooks lesen", () => listNotebooks(page)))
    .filter((notebook) => notebook.title === title)
    .map(({ id }) => id);
  if (existing.length > 1)
    throw new Problem(`„${title}“ gibt es mehrmals. Nichts wurde geändert.`);
  const id =
    existing[0] ??
    (await step("Notebook anlegen", () => createNotebook(page, title)));

  const sources = await readSources(page, id);
  const file = sources.find(({ filename }) => filename === pdf.name);
  const history = nextStep(await readExchanges(page, id), questions, file?.id);
  if (file?.state.status === "ready" && history === "done")
    return `„${title}“ ist schon vollständig. Nichts wurde geändert.`;
  // Ab hier würde etwas geändert. Das geht nur, wenn alles im Notebook aus diesem Skript stammt.
  if (history === "foreign" || sources.some((source) => source !== file))
    throw new Problem(
      `In „${title}“ liegen eigene Dateien oder Fragen. Nichts wurde geändert. Benenne das Notebook um oder lösche es, dann legt der Befehl ein neues an.`,
    );
  if (file && file.state.status !== "ready")
    throw new Problem(
      `Die Datei in „${title}“ ist nicht bereit. Lösche das Notebook in der App und starte den Befehl noch einmal.`,
    );

  await openNotebook(page, id);
  if (!file) await step("PDF hochladen", () => upload(page, pdf));
  // Erst nach dem Upload hat eine neue Datei ihre ID.
  const sourceId = (await readSources(page, id))[0]?.id;
  const readNext = async () =>
    nextStep(await readExchanges(page, id), questions, sourceId);

  for (let restarts = 0; ;) {
    const next = await readNext();
    if (next === "done") return `„${title}“ ist fertig.`;
    if (next === "foreign")
      throw new Problem("Im Verlauf ist eine fremde Frage dazugekommen.");
    if (next === "running")
      throw new Problem(
        "Eine Frage läuft noch. Starte den Befehl in zwei Minuten noch einmal.",
      );
    if (next === "clear") {
      if (restarts++ === MAX_RESTARTS)
        throw new Problem(
          "Eine Antwort ist gescheitert oder hat nicht die erwarteten Belege. Starte den Befehl später noch einmal.",
        );
      await page.waitForTimeout(PAUSE_MS);
      // In der Pause kann jemand gefragt haben.
      if ((await readNext()) !== "clear") continue;
      await step("Verlauf neu beginnen", () => clearChat(page));
      continue;
    }
    await step(`Frage: ${next.ask}`, async () => {
      const { problem } = await ask(page, next.ask);
      if (!problem) return;
      console.log(`  Die App meldet: ${problem}`);
      // Steht die Frage im Verlauf, beginnt er gleich von vorn. Sonst hat die App sie gar nicht angenommen.
      if ((await readNext()) !== "clear")
        throw new Problem("Die App hat die Frage nicht angenommen.");
    });
  }
}

if (import.meta.main)
  await runSignedIn((page, step) => fill(page, step, readSample()));
