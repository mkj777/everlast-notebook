import { readFileSync } from "node:fs";
import type { Exchange } from "../../src/modules/conversation/domain/exchange";
import type { Pdf } from "./app.ts";

export type SampleQuestion = {
  text: string;
  /** Auf so vielen verschiedenen Seiten muss die Antwort Belege haben. 0: Dazu steht nichts im PDF. */
  pages: number;
};

export type Sample = { title: string; pdf: Pdf; questions: SampleQuestion[] };

/** Was die Prüfer nach dem Anmelden sehen. */
export const readSample = (): Sample => ({
  title: "Ferienhaus am See",
  pdf: {
    name: "Gästemappe.pdf",
    mimeType: "application/pdf",
    buffer: readFileSync(new URL("gaestemappe.pdf", import.meta.url)),
  },
  questions: [
    {
      text: "Was kostet es, wenn ich meinen Hund mitbringe, und welche Regeln gelten für ihn?",
      pages: 2,
    },
    // Nur mit dem Verlauf ist klar, wer gemeint ist.
    { text: "Darf er mit in die Sauna?", pages: 1 },
    { text: "Kann ich am Haus mein Elektroauto laden?", pages: 0 },
  ],
});

/**
 * Was als Nächstes zu tun ist, damit der Verlauf mit den Beispielfragen beginnt. Was danach kommt, stammt
 * von den Prüfern. Geleert wird nur, wenn der ganze Verlauf aus Beispielfragen besteht.
 * Belege zählen nur, wenn sie auf `sourceId` zeigen, die Datei im Notebook. Andere lassen sich nicht öffnen.
 */
export function nextStep(
  exchanges: Exchange[],
  questions: SampleQuestion[],
  sourceId: string | undefined,
): "done" | "foreign" | "running" | "clear" | { ask: string } {
  const own = exchanges.slice(0, questions.length);
  if (own.some(({ question }, index) => question !== questions[index]!.text))
    return "foreign";
  const good = own.every(({ answer }, index) => {
    const { pages } = questions[index]!;
    if (answer?.kind === "no_match") return pages === 0;
    if (answer?.kind !== "answer" || pages === 0) return false;
    const cited = answer.citations.filter((cite) => cite.sourceId === sourceId);
    return new Set(cited.map(({ page }) => page)).size >= pages;
  });
  if (good) {
    const next = questions[own.length];
    return next ? { ask: next.text } : "done";
  }
  if (exchanges.length > questions.length) return "foreign";
  return own.some(({ answer }) => answer === null) ? "running" : "clear";
}
