import { describe, expect, it } from "vitest";
import { citeAnswer, splitAtCitations, type FoundCitation } from "./citations";

const READY = new Map([
  ["gesetz", "gesetz"],
  ["vertrag", "vertrag"],
]);

/** Ein Zitat, das `claim` im Text belegt. */
const cite = (
  text: string,
  claim: string,
  change: Partial<FoundCitation> = {},
): FoundCitation => ({
  sourceId: "gesetz",
  page: 3,
  quotedText: "Die Pause dauert mindestens 30 Minuten.",
  start: text.indexOf(claim),
  end: text.indexOf(claim) + claim.length,
  ...change,
});

/** Die Antwort, wie man sie liest: „Mindestens 30 Minuten.[1]“ */
function readable(text: string, citations: FoundCitation[]) {
  const answer = citeAnswer({ text, citations }, READY);
  if (answer.kind !== "answer") return answer.kind;
  return splitAtCitations(answer.text, answer.citations)
    .map((part) => (typeof part === "number" ? `[${part}]` : part))
    .join("");
}

describe("nur geprüfte Zitate", () => {
  const TEXT = "Mindestens 30 Minuten.";
  const good = cite(TEXT, "Mindestens 30 Minuten");

  it.each([
    ["auf eine fremde, gelöschte oder nicht bereite Quelle", { sourceId: "x" }],
    ["ohne Quelle", { sourceId: null }],
    ["ohne Seite", { page: null }],
    ["mit unmöglicher Seite", { page: 0 }],
    ["mit halber Seite", { page: 1.5 }],
    ["ohne Textstelle", { quotedText: " \n" }],
  ])("%s: verworfen, die Ziffern bleiben lückenlos", (_case, change) => {
    const bad = { ...good, ...change };
    expect(readable(TEXT, [bad, good])).toBe("Mindestens 30 Minuten.[1]");
    // Bleibt keins übrig, wird auch der Text nicht gezeigt.
    expect(readable(TEXT, [bad])).toBe("no_match");
  });

  it("ohne Zitate oder ohne Text gibt es keine Antwort", () => {
    expect(readable(TEXT, [])).toBe("no_match");
    expect(readable(" ", [{ ...good, start: 0, end: 1 }])).toBe("no_match");
  });
});

describe("Ziffern", () => {
  it("stehen hinter dem Satzzeichen und zählen in Leserichtung", () => {
    const text = "Mindestens 30 Minuten. Bei zehn Stunden 45 (§ 4).";
    const citations = [
      cite(text, "Bei zehn Stunden 45 (§ 4", { page: 4 }),
      cite(text, "Mindestens 30 Minuten"),
    ];
    expect(readable(text, citations)).toBe(
      "Mindestens 30 Minuten.[1] Bei zehn Stunden 45 (§ 4).[2]",
    );
  });

  it("dieselbe Stelle behält ihre Ziffer, auch doppelt am selben Ort", () => {
    const text = "Erstens A.\n2. B.";
    const citations = [
      cite(text, "Erstens A"),
      cite(text, "Erstens A."),
      cite(text, "B"),
      cite(text, "B", { sourceId: "vertrag" }),
    ];
    expect(readable(text, citations)).toBe("Erstens A.[1]\n2. B.[1][2]");
  });

  it("bleiben an ihrem Platz, wenn Markdown wegfällt", () => {
    const text =
      "## Pflicht\nAb **20 Personen**. Sonst:\n\n*   freiwillig\n    * selten ";
    const citations = [
      cite(text, "Ab **20 Personen**"),
      cite(text, "freiwillig", { page: 4 }),
      cite(text, "selten", { page: 5 }),
    ];
    expect(readable(text, citations)).toBe(
      "Pflicht\nAb 20 Personen.[1] Sonst:\n\n- freiwillig[2]\n    - selten[3]",
    );
  });

  it("vertragen Positionen außerhalb des Textes", () => {
    const text = "Kurz.";
    const citation = cite(text, "Kurz", { start: 90, end: 99 });
    expect(readable(text, [citation])).toBe("Kurz.[1]");
  });
});

describe("mehrere Aussagen aus einem Abschnitt", () => {
  const quotedText =
    "Bei Verarbeitung zur Markt- oder Meinungsforschung gilt das immer. Sonst ab 20 Personen.";

  it("andere Stelle, eigene Ziffer", () => {
    const text = "Es reichen 20 Personen. Bei Meinungsforschung immer.";
    const citations = [
      cite(text, "Bei Meinungsforschung immer", { quotedText }),
      cite(text, "Es reichen 20 Personen", { quotedText }),
    ];
    expect(readable(text, citations)).toBe(
      "Es reichen 20 Personen.[1] Bei Meinungsforschung immer.[2]",
    );
    expect(citeAnswer({ text, citations }, READY)).toMatchObject({
      citations: [
        { quotedText, excerpt: "Sonst ab 20 Personen." },
        {
          quotedText,
          excerpt:
            "Bei Verarbeitung zur Markt- oder Meinungsforschung gilt das immer.",
        },
      ],
    });
  });

  it("dieselbe Stelle, dieselbe Ziffer", () => {
    const text = "Es reichen 20 Personen. Also 20.";
    const citations = [
      cite(text, "Es reichen 20 Personen", { quotedText }),
      cite(text, "Also 20", { quotedText }),
    ];
    expect(readable(text, citations)).toBe(
      "Es reichen 20 Personen.[1] Also 20.[1]",
    );
  });

  it("sagt das Stück vor der Ziffer nichts, hilft die ganze Zeile", () => {
    const text = "Es reichen 20 Personen und mehr.";
    const citations = [
      cite(text, "Es reichen 20 Personen", { quotedText }),
      cite(text, " und mehr", { quotedText }),
    ];
    expect(readable(text, citations)).toBe(
      "Es reichen 20 Personen[1] und mehr.[1]",
    );
  });

  it("teilt die Aussage kein Wort mit dem Abschnitt, gilt er ganz", () => {
    const text = "Yes.";
    expect(
      citeAnswer(
        { text, citations: [cite(text, "Yes", { quotedText })] },
        READY,
      ),
    ).toMatchObject({ citations: [{ excerpt: quotedText }] });
  });
});

it("nennt Dateien nie bei ihrer ID, und die Ziffern bleiben an ihrem Platz", () => {
  const id = "b03f7cf2-e0d6-41b5-9c0d-0ca7be4cffc2";
  const text = `- Mappe.pdf (\`${id}.pdf\`): Regeln.\n- In ${id}.pdf steht mehr [${id}.pdf].`;
  const until = (part: string) => ({
    sourceId: id,
    quotedText: part,
    start: 0,
    end: text.indexOf(part) + part.length,
  });
  const answer = citeAnswer(
    {
      text,
      citations: [
        cite(text, "", until(`(\`${id}.pdf`)),
        cite(text, "", until("Regeln")),
        cite(text, "", until("steht mehr")),
      ],
    },
    new Map([[id, "Mappe.pdf"]]),
  );
  if (answer.kind !== "answer") throw new Error("keine Antwort");
  expect(splitAtCitations(answer.text, answer.citations).join("|")).toBe(
    "- Mappe.pdf:|1| Regeln.|2|\n- In Mappe.pdf steht mehr.|3",
  );
});

it("Zeichen, die Postgres nicht speichert, sind weg", () => {
  const text = "Ja\0 \uD800.";
  const answer = citeAnswer(
    { text, citations: [cite(text, "Ja", { quotedText: "J\0a \uDC00" })] },
    READY,
  );
  expect(JSON.stringify(answer)).not.toMatch(/\\u0000|\\ud800|\\udc00/i);
  expect(answer).toMatchObject({ kind: "answer" });
});
