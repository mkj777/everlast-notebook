import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { citeAnswer } from "@/modules/conversation/domain/citations";
import type { Citation } from "@/modules/conversation/domain/exchange";
import { readCitations } from "@/modules/conversation/infrastructure/answer-prompt";
import { addReadySource, admin } from "./notebook";

/** Eine bereite Datei, die auch wirklich im Storage liegt. */
export async function addPdf(
  userId: string,
  notebookId: string,
  path: string,
  { name, pages }: { name: string; pages: number },
) {
  const id = await addReadySource(userId, notebookId, `${name}.pdf`);
  const update = (change: object) =>
    admin
      .from("sources")
      .update(change)
      .eq("id", id)
      .select("storage_path")
      .single()
      .throwOnError();
  const pdf = await readFile(path);
  // Der Storage nimmt nur an, was noch hochgeladen wird, in der angekündigten Größe.
  const { data } = await update({
    status: "uploading",
    size_bytes: pdf.length,
  });
  const { error } = await admin.storage
    .from("sources")
    .upload(data.storage_path, pdf, {
      contentType: "application/pdf",
    });
  if (error) throw error;
  await update({ status: "ready", page_count: pages });
  return id;
}

/** Eine fertige Antwort im Verlauf. */
export async function addAnswer(
  userId: string,
  notebookId: string,
  question: string,
  { text, citations }: { text: string; citations: Citation[] },
) {
  const row = { user_id: userId, notebook_id: notebookId };
  const { data } = await admin
    .from("messages")
    .insert({
      ...row,
      role: "user",
      content: question,
      asked_at: new Date().toISOString(),
    })
    .select("id")
    .single()
    .throwOnError();
  await admin
    .from("messages")
    .insert({
      ...row,
      role: "assistant",
      kind: "answer",
      content: text,
      answer_to: data.id,
      citations: citations.map((citation) => ({
        source_id: citation.sourceId,
        page: citation.page,
        quoted_text: citation.quotedText,
        excerpt: citation.excerpt,
        positions: citation.positions,
      })),
    })
    .throwOnError();
}

type Row = { id: string; text: string; cited: string[]; excerpts: string[] };
const measured: Row[] = JSON.parse(
  readFileSync("scripts/eval/results/2026-12-22-app-prompt.json", "utf8"),
).rows;

/** Eine echte Antwort von Gemini aus der Messung, so geprüft wie in der App. */
export function realAnswer(id: string, sources: Record<string, string>) {
  const { text, cited, excerpts } = measured.find((row) => row.id === id)!;
  const answer = citeAnswer(
    {
      text,
      citations: cited.map((place, index) => {
        const [source, page] = place.split(":");
        return {
          sourceId: sources[source!]!,
          page: Number(page),
          quotedText: excerpts[index]!,
          start: 0,
          end: text.length,
        };
      }),
    },
    new Map(Object.entries(sources).map(([name, id]) => [id, `${name}.pdf`])),
  );
  if (answer.kind !== "answer") throw new Error(`${id} hat keine Zitate`);
  return answer;
}

/** Der Text von `rechnung.pdf`, wie die App ihn liest und dem Modell als einen Abschnitt gibt. */
const INVOICE =
  "Studio Beispiel, Musterweg 1, 12345 Musterstadt An die Muster GmbH, Beispielallee 2, 12345 Musterstadt " +
  "Rechnung Nr. 2026-007 Beschreibung Menge Einzelpreis Gesamtpreis " +
  "1. Planung & Aufbau 12,90 Std 60,00 EUR 774,00 EUR 2. Gestaltung 12,43 Std 60,00 EUR 745,80 EUR " +
  "3. Startseite, Konten 9,70 Std 60,00 EUR 582,00 EUR 4. Suche, Verwaltung 23,50 Std 60,00 EUR 1.410,00 EUR " +
  "5. E-Mail-Versand, Abbonements 7,55 Std 60,00 EUR 453,00 EUR 6. Abnahme 4,90 Std 60,00 EUR 294,00 EUR " +
  "Gesamtbetrag 4.258,80 EUR Zahlungsbedingungen: Zahlung innerhalb von 7 Tagen ab Rechnungseingang ohne " +
  "Abzüge. Der Betrag ist bis zum 07.09.2026 fällig.";

/** Zwei Aussagen, die beide denselben Abschnitt belegen, so gelesen wie eine Antwort des Modells. */
export function invoiceAnswer(sourceId: string) {
  const found = readCitations(
    "Ich finde, die Rechnung ist klar gegliedert, aber mir ist ein kleiner Mangel aufgefallen: Bei Position 5 " +
      "ist das Wort „Abbonements“ mit Doppel-b geschrieben [#1]. Außerdem sind die Zahlungsbedingungen mit " +
      "einer Frist von nur 7 Tagen ab Rechnungseingang sehr kurz bemessen [#1].",
    [{ sourceId, filename: "Rechnung.pdf", page: 1, text: INVOICE }],
  );
  const answer = citeAnswer(found, new Map([[sourceId, "Rechnung.pdf"]]));
  if (answer.kind !== "answer") throw new Error("Die Antwort hat keine Zitate");
  return answer;
}
