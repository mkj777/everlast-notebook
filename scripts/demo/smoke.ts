import { randomBytes } from "node:crypto";
import type { Page } from "@playwright/test";
import { Problem } from "./access.ts";
import {
  ask,
  createNotebook,
  deleteNotebook,
  listNotebooks,
  openCitation,
  runSignedIn,
  upload,
  type Step,
} from "./app.ts";
import { readSample } from "./sample.ts";

// Prüft die laufende App als Nutzer: anmelden, Frage stellen, Zitat öffnen. pnpm smoke
// Alles geschieht in einem eigenen Notebook, das am Ende wieder verschwindet.

const TITLE = /^Rauchtest [0-9a-f]{8}$/;

export async function smoke(page: Page, step: Step) {
  const old = (await listNotebooks(page)).filter(({ title }) =>
    TITLE.test(title),
  );
  for (const { title } of old)
    console.log(
      `  „${title}“ blieb von einem abgebrochenen Lauf übrig. Du kannst es löschen.`,
    );

  const id = await step("Notebook anlegen", () =>
    createNotebook(page, `Rauchtest ${randomBytes(4).toString("hex")}`),
  );
  try {
    await step("PDF hochladen", () => upload(page, readSample().pdf));
    const citation = await step("Frage stellen", async () => {
      const answer = await ask(page, "Ab wie viel Uhr können wir ins Haus?");
      if (answer.problem)
        throw new Problem(`Die App meldet: ${answer.problem}`);
      if (!answer.citation)
        throw new Problem(
          "Die App findet nichts dazu, obwohl es auf Seite 2 des PDFs steht.",
        );
      return answer.citation;
    });
    await step("Zitat öffnen", () => openCitation(page, citation));
  } finally {
    await step("Aufräumen", () => deleteNotebook(page, id));
  }
  return "Rauchtest bestanden.";
}

if (import.meta.main) await runSignedIn(smoke);
