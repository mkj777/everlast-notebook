import { readFileSync } from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { beforeAll, describe, expect, it } from "vitest";
import { citeAnswer } from "./citations";
import { locateCitation, type PageText } from "./locate-citation";

/** Der markierte Text, Zeilen und Spalten mit Leerzeichen verbunden. */
function marked(
  citation: { quotedText: string; excerpt: string },
  pages: PageText[],
) {
  const ranges = locateCitation(citation, pages);
  return (
    ranges &&
    ranges.map(({ page, item, start, end }) =>
      pages
        .find((one) => one.page === page)!
        .items[item]!.slice(start, end)
        .trim(),
    )
  );
}

const quote = (excerpt: string, quotedText = excerpt) => ({
  excerpt,
  quotedText,
});

describe("Text, den die Suche anders liest als pdf.js", () => {
  it("Umlaute aus zwei Zeichen, Ligaturen, Trennstriche und weiche Trennzeichen", () => {
    const page = {
      page: 1,
      items: [
        "Vorher. Die Verpﬂichtung zur Ru\u0308ckga-",
        "be betri\u00ADfft alle Schlu\u0308ssel. Nachher.",
      ],
    };
    expect(
      marked(quote("Die Verpflichtung zur Rückgabe betrifft alle Schlüssel."), [
        page,
      ]),
    ).toEqual([
      "Die Verpﬂichtung zur Ru\u0308ckga-",
      "be betri\u00ADfft alle Schlu\u0308ssel.",
    ]);
  });

  it("Tabellen mit Trennern", () => {
    const items = ["Kaution", " ", "2.400 Euro", "Miete kalt", "800 Euro"];
    expect(
      marked(quote("| Kaution | 2.400 Euro | Miete kalt | 800 Euro |"), [
        { page: 3, items },
      ]),
    ).toEqual(["Kaution", "2.400 Euro", "Miete kalt", "800 Euro"]);
  });

  it("steht der Satz mehrmals da, entscheidet sein Umfeld", () => {
    const same = "Die Frist beträgt zwei Wochen.";
    const items = [
      `Für die Kündigung gilt: ${same}`,
      `Für den Widerruf gilt: ${same}`,
    ];
    expect(
      locateCitation(quote(same, `Für den Widerruf gilt: ${same}`), [
        { page: 1, items },
      ]),
    ).toEqual([{ page: 1, item: 1, start: 23, end: 53 }]);
  });

  it("geht der Satz auf der nächsten Seite weiter, bleiben Fuß- und Kopfzeile frei", () => {
    const pages = [
      {
        page: 4,
        items: [
          "Mietvertrag Musterstraße",
          "Der Vermieter darf die Wohnung nur",
          "Seite 4 von 9",
        ],
      },
      {
        page: 5,
        items: [
          "Mietvertrag Musterstraße",
          "nach Ankündigung betreten.",
          "Seite 5 von 9",
        ],
      },
    ];
    expect(
      marked(
        quote(
          "Der Vermieter darf die Wohnung nur Seite 4 von 9 Mietvertrag Musterstraße nach Ankündigung betreten.",
        ),
        pages,
      ),
    ).toEqual([
      "Der Vermieter darf die Wohnung nur",
      "nach Ankündigung betreten.",
    ]);
  });

  it("Buchstaben aus zwei UTF-16-Einheiten am Rand zählen nicht als Satzzeichen", () => {
    const sentence = "Die Kaution wird verzinst.";
    const items = [`𝑎𝑏𝑐𝑑𝑒(${sentence})𝑥𝑦𝑧𝑤`];
    expect(marked(quote(sentence), [{ page: 1, items }])).toEqual([
      `(${sentence})`,
    ]);
  });

  it("eine sehr lange Punktreihe davor hält die Suche nicht auf", () => {
    const sentence = "Die Kaution wird verzinst.";
    const page = { page: 1, items: [`${".".repeat(90_000)} x${sentence}`] };
    const start = performance.now();
    expect(marked(quote(sentence), [page])).toEqual([sentence]);
    expect(performance.now() - start).toBeLessThan(1_000);
  });

  it("markiert nichts, wenn der Satz nicht dasteht", () => {
    const items = ["Die Frist beträgt zwei Wochen ab Zugang der Kündigung."];
    const pages = [{ page: 1, items }];
    for (const excerpt of [
      "Die Kaution wird nach Auszug binnen sechs Monaten verzinst zurückgezahlt.",
      "Die Frist beträgt zwei Wochen, danach fallen Gebühren in Höhe von zwölf Euro an.",
      "…",
    ])
      expect(locateCitation(quote(excerpt), pages)).toBeNull();
    expect(locateCitation(quote("Die Frist beträgt"), [])).toBeNull();
  });
});

it("eine Rechnung: markiert die Zeile der Tabelle und den Satz darunter", async () => {
  const pdf = await getDocument({
    data: new Uint8Array(readFileSync("tests/fixtures/retrieval/rechnung.pdf")),
    verbosity: 0,
  }).promise;
  const { items } = await (await pdf.getPage(1)).getTextContent();
  const page = {
    page: 1,
    items: items.flatMap((item) => ("str" in item ? item.str : [])),
  };
  const quotedText = page.items.join(" ").replace(/\s+/g, " ").trim();
  const text =
    "Bei Position 5 steht „Abbonements“. Die Frist von 7 Tagen ab Rechnungseingang ist kurz.";
  const end = text.indexOf(" Die Frist");
  const cited = { sourceId: "rechnung", page: 1, quotedText };
  const answer = citeAnswer(
    {
      text,
      citations: [
        { ...cited, start: 0, end },
        { ...cited, start: end, end: text.length },
      ],
    },
    new Map([["rechnung", "rechnung.pdf"]]),
  );
  if (answer.kind !== "answer") throw new Error("ohne Zitat");
  expect(
    answer.citations.map((citation) =>
      marked(citation, [page])!.filter(Boolean).join(" "),
    ),
  ).toEqual([
    "5. E-Mail-Versand, Abbonements 7,55 Std 60,00 EUR 453,00 EUR",
    "Zahlungsbedingungen: Zahlung innerhalb von 7 Tagen ab Rechnungseingang ohne Abzüge.",
  ]);
});

type Row = { id: string; text: string; cited?: string[]; excerpts?: string[] };

describe("die gespeicherten Antworten aus der Messung", () => {
  const rows: Row[] = JSON.parse(
    readFileSync("scripts/eval/results/2026-12-22-app-prompt.json", "utf8"),
  ).rows;
  const cases = rows.flatMap(({ id, text, cited, excerpts }) =>
    (excerpts ?? []).map((quotedText, index) => {
      const [source, page] = cited![index]!.split(":");
      return { id, text, quotedText, source: source!, page: Number(page) };
    }),
  );
  const texts = new Map<string, string[][]>();

  beforeAll(async () => {
    for (const name of new Set(cases.map(({ source }) => source))) {
      const pdf = await getDocument({
        data: new Uint8Array(
          readFileSync(`tests/fixtures/retrieval/${name}.pdf`),
        ),
        verbosity: 0,
      }).promise;
      const pages: string[][] = [];
      for (let number = 1; number <= pdf.numPages; number++) {
        const { items } = await (await pdf.getPage(number)).getTextContent();
        pages.push(items.flatMap((item) => ("str" in item ? item.str : [])));
      }
      texts.set(name, pages);
    }
  }, 30_000);

  function markedIn({ text, quotedText, source, page }: (typeof cases)[0]) {
    const answer = citeAnswer(
      {
        text,
        citations: [
          { sourceId: source, page, quotedText, start: 0, end: text.length },
        ],
      },
      new Map([[source, source]]),
    );
    if (answer.kind !== "answer") throw new Error("ohne Zitat");
    const pages = [page, page + 1].flatMap((number) => {
      const items = texts.get(source)![number - 1];
      return items ? { page: number, items } : [];
    });
    return marked(answer.citations[0]!, pages);
  }

  it("lassen sich alle markieren, keine über die halbe Seite", () => {
    expect(cases.length).toBeGreaterThan(10);
    for (const one of cases) {
      const found = markedIn(one)?.join(" ");
      expect(found, one.id).toBeTruthy();
      expect(found!.length, one.id).toBeLessThan(600);
    }
  });

  it.each([
    ["bdsg-dienstsitz", "Der Dienstsitz ist Bonn."],
    // Zweispaltig, der Satz bricht um.
    [
      "ragas-annotatoren",
      "For answer relevance, they agreed in around 90% of the cases.",
    ],
    // Eine Liste ohne Satzpunkte.
    ["csf-praa05", /^PR\.AA-05: Access permissions.*separation of duties$/],
    // Der Abschnitt beginnt auf Seite 4, die Tabelle steht auf Seite 5.
    ["folge-gptscore", /GPT Score 0\.72 0\.52 0\.63/],
    // Über zwei Seiten, ohne „Seite 18 von 46“ dazwischen.
    [
      "bdsg-diebstahl",
      /^tatsächliche Anhaltspunkte.*Aufdeckung erforderlich ist und das schutzwürdige.*unverhältnismäßig sind\.$/,
    ],
  ])("%s", (id, expected) => {
    const found = markedIn(cases.find((one) => one.id === id)!)?.join(" ");
    expect(found).toMatch(
      typeof expected === "string"
        ? new RegExp(`^${expected.replace(".", "\\.")}$`)
        : expected,
    );
  });
});
