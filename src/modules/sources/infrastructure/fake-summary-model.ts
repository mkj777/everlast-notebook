import type { SummaryModel } from "../application/ports";

/**
 * Fasst ohne Schlüssel und Netz zusammen: Die erste Zeile der Datei wird zum Titel. „langsam“ im Text braucht
 * drei Sekunden, „unlesbar“ scheitert.
 */
export class FakeSummaryModel implements SummaryModel {
  async summarize(text: string) {
    if (text.includes("langsam"))
      await new Promise((resolve) => setTimeout(resolve, 3_000));
    if (text.includes("unlesbar")) throw new Error("Beispielfehler");
    const title = text.trim().split("\n")[0]!.slice(0, 60).trim();
    return {
      title,
      topic: `Alles zu „${title}“`,
      text: `Es geht um „${title}“. Die wichtigsten Punkte stehen am Anfang.`,
    };
  }
}
