import { describe, expect, it } from "vitest";
import { findExcerpt } from "./excerpt";

describe("Tabelle ohne Satzzeichen", () => {
  // So liest die App `tests/fixtures/retrieval/rechnung.pdf`.
  const invoice =
    "Rechnung Nr. 2026-007 Beschreibung Menge Einzelpreis Gesamtpreis " +
    "1. Planung & Aufbau 12,90 Std 60,00 EUR 774,00 EUR 2. Gestaltung 12,43 Std 60,00 EUR 745,80 EUR " +
    "3. Startseite, Konten 9,70 Std 60,00 EUR 582,00 EUR 4. Suche, Verwaltung 23,50 Std 60,00 EUR 1.410,00 EUR " +
    "5. E-Mail-Versand, Abbonements 7,55 Std 60,00 EUR 453,00 EUR 6. Abnahme 4,90 Std 60,00 EUR 294,00 EUR " +
    "Gesamtbetrag 4.258,80 EUR Zahlungsbedingungen: Zahlung innerhalb von 7 Tagen ab Rechnungseingang ohne " +
    "Abzüge. Der Betrag ist bis zum 07.09.2026 fällig.";

  it.each([
    [
      "ein wörtlich zitiertes Wort",
      "Ich finde, die Rechnung ist klar gegliedert, aber mir ist ein kleiner Mangel aufgefallen: Bei Position 5 ist das Wort „Abbonements“ mit Doppel-b geschrieben",
      "5. E-Mail-Versand, Abbonements 7,55 Std 60,00 EUR 453,00 EUR",
    ],
    [
      "ein Satz unter der Tabelle",
      "Außerdem sind die Zahlungsbedingungen mit einer Frist von nur 7 Tagen ab Rechnungseingang sehr kurz bemessen",
      "Zahlungsbedingungen: Zahlung innerhalb von 7 Tagen ab Rechnungseingang ohne Abzüge.",
    ],
    [
      "die Summe, anders geschrieben",
      "Insgesamt kostet das 4258,80 €",
      "Gesamtbetrag 4.258,80 EUR",
    ],
    [
      "ein Betrag ohne Nachkommastellen",
      "The most expensive item costs 1,410 euros",
      "4. Suche, Verwaltung 23,50 Std 60,00 EUR 1.410,00 EUR",
    ],
    [
      "die Überschrift",
      "Es ist die Rechnung 2026-007",
      "Rechnung Nr. 2026-007 Beschreibung Menge Einzelpreis Gesamtpreis",
    ],
  ])("%s", (_case, claim, expected) => {
    expect(findExcerpt(invoice, claim)).toBe(expected);
  });

  it("ohne Nummern trennen die Beträge die Zeilen", () => {
    const table =
      "Frühstück 2 12,00 EUR 24,00 EUR Bettwäsche 4 8,00 EUR 32,00 EUR Summe 56,00 EUR";
    expect(findExcerpt(table, "Die Bettwäsche kostet 32 Euro")).toBe(
      "Bettwäsche 4 8,00 EUR 32,00 EUR",
    );
    const scores = "Ragas 0.95 0.78 0.70 GPT Score 0.72 0.52 0.63";
    expect(findExcerpt(scores, "GPT Score erreicht 0,72")).toBe(
      "GPT Score 0.72 0.52 0.63",
    );
  });
});

describe("Fließtext", () => {
  it("der Satz, der die Aussage stützt, nicht der Anfang des Abschnitts", () => {
    const text =
      "Gegenüber einem Verantwortlichen gilt Absatz 5. Ein Beauftragter ist zu benennen, sobald 20 Personen beschäftigt sind. Die Kosten trägt der Betrieb.";
    expect(
      findExcerpt(text, "Ab 20 Personen ist ein Beauftragter Pflicht"),
    ).toBe(
      "Ein Beauftragter ist zu benennen, sobald 20 Personen beschäftigt sind.",
    );
    // Eine Antwort in einer anderen Sprache teilt oft kein Wort mit der Quelle. Ein einzelner Satz wäre geraten.
    expect(findExcerpt(text, "Yes")).toBeNull();
  });

  it("ein Wort, das überall steht, zeigt auf nichts", () => {
    const text =
      "Die Miete ist im Voraus zu zahlen. Zur Miete kommen Nebenkosten. Die Miete steigt jährlich.";
    expect(
      findExcerpt(text, "Nebenkosten zahlt man zusätzlich zur Miete"),
    ).toBe("Zur Miete kommen Nebenkosten.");
  });

  it("was näher an der Ziffer steht, zählt mehr", () => {
    const text =
      "Protokoll der Sitzung vom 16. April 2026. Das Budget steigt auf 15.500 Euro.";
    expect(
      findExcerpt(
        text,
        "Laut Protokoll vom 16. April 2026 beträgt das Budget 15.500 Euro",
      ),
    ).toBe("Das Budget steigt auf 15.500 Euro.");
  });

  it("Abkürzungen, Daten und Beträge beenden keinen Satz", () => {
    const text =
      "Es gilt § 5 Abs. 1 Nr. 3 des Vertrags. Er läuft vom 1. Mai 2026 bis zum 2. Juni 2026. Er kostet 12,50 EUR Miete und 3,40 EUR Strom.";
    expect(findExcerpt(text, "Nach § 5 des Vertrags")).toBe(
      "Es gilt § 5 Abs. 1 Nr. 3 des Vertrags.",
    );
    expect(findExcerpt(text, "Bis zum 2. Juni 2026")).toBe(
      "Er läuft vom 1. Mai 2026 bis zum 2. Juni 2026.",
    );
    expect(findExcerpt(text, "Der Strom kostet 3,40 Euro")).toBe(
      "Er kostet 12,50 EUR Miete und 3,40 EUR Strom.",
    );
  });

  it.each([
    [
      "eine Spanne aus Daten ist keine Tabellenzeile",
      "Der Kurs läuft vom 01.05.2026 bis zum 31.07.2026 in den Räumen der Volkshochschule.",
      "Er findet in der Volkshochschule statt",
    ],
    [
      "eine Preisspanne ist keine Tabellenzeile",
      "Die Miete steigt von 12,50 auf 14,00 Euro pro Quadratmeter im Bestand.",
      "Das betrifft den Bestand",
    ],
    [
      "eine Ordnungszahl ist keine Nummerierung",
      "Der Umsatz stieg im 1. Quartal um acht Prozent und fiel im 2. Quartal wegen der Lieferprobleme deutlich.",
      "Im 1. Quartal stieg der Umsatz",
    ],
  ])("%s", (_case, text, claim) => {
    expect(findExcerpt(text, claim)).toBe(text);
  });

  it("„Junior“ ist kein Monat", () => {
    const text =
      "1. Senior Entwickler in Berlin 2. Junior Entwickler in Hamburg 3. Designer in Köln";
    expect(findExcerpt(text, "Gesucht wird ein Junior")).toBe(
      "2. Junior Entwickler in Hamburg",
    );
  });

  it("„3,5“ ist nicht „35“", () => {
    const text =
      "Die Frist beträgt 35 Tage. Der Zinssatz liegt bei 3,5 Prozent.";
    expect(findExcerpt(text, "Die Zinsen betragen 3,5 %")).toBe(
      "Der Zinssatz liegt bei 3,5 Prozent.",
    );
  });

  it("nummerierte Einträge behalten ihre Nummer", () => {
    const text =
      "Dort trägst du ein: 1. Den Link zum Repository. 2. Den Link zur Anwendung 3. Einen Testzugang";
    expect(findExcerpt(text, "Du brauchst einen Testzugang")).toBe(
      "3. Einen Testzugang",
    );
  });
});

it("ein präparierter Abschnitt hält die Suche nicht auf", () => {
  const start = performance.now();
  for (const part of ["1,", "1,1 ", "1. A ", "„", "1,1 a ", "9", "a-1"]) {
    const text = part.repeat(1_500 / part.length);
    findExcerpt(text, text);
  }
  expect(performance.now() - start).toBeLessThan(1_000);
});
