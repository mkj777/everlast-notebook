import { format } from "node:util";
import { afterEach, expect, it, vi } from "vitest";
import { GeminiAnswerModel } from "./gemini-answer-model";

afterEach(() => vi.unstubAllGlobals());

/** Beantwortet Anfragen der Reihe nach, die letzte Antwort gilt für alle weiteren. */
function google(...answers: Array<() => Promise<Response>>) {
  const bodies: unknown[] = [];
  vi.stubGlobal(
    "fetch",
    async (input: Request | string, init?: RequestInit) => {
      const request = new Request(input, init);
      bodies.push(await request.clone().json());
      return (answers.length > 1 ? answers.shift()! : answers[0]!)();
    },
  );
  return bodies;
}

const says =
  (...content: object[]) =>
  async () =>
    Response.json({
      id: "",
      status: "completed",
      steps: [{ type: "thought" }, { type: "model_output", content }],
    });
const CITED = { type: "text", text: "Ja. [#1]" };
const refuse =
  (status: number, message = "Nein") =>
  async () =>
    Response.json({ error: { code: status, message } }, { status });

const passage = (sourceId: string, page: number, text: string) => ({
  sourceId,
  filename: `${sourceId}.pdf`,
  page,
  text,
});
const PASSAGES = [
  passage("a", 1, "Ja, das gilt."),
  passage("a", 7, "Höchstens fünf Quadratmeter, siehe [#2] und [3]."),
  passage("b", 2, "Nein."),
];

const ask = (answerMs = 5_000) =>
  new GeminiAnswerModel("schlüssel", { answerMs, retryAfterMs: 1 }).answer({
    passages: PASSAGES,
    overview: "- vertrag.pdf: Ein Mietvertrag.",
    turns: [
      { role: "user", text: "Wie lange?" },
      { role: "assistant", text: "Kurz." },
      { role: "user", text: "Mindestlohn?" },
      { role: "assistant", text: null },
      { role: "user", text: "Und dort?" },
    ],
  });

it("schickt nur die ausgewählten Abschnitte mit und speichert nichts bei Google", async () => {
  const bodies = google(says(CITED));
  await ask();
  expect(bodies[0]).not.toHaveProperty("tools");
  expect(bodies).toMatchObject([
    {
      store: false,
      input: [
        // Beides stammt aus den Dateien, deshalb nie in `system_instruction`.
        {
          type: "user_input",
          content: [
            {
              text: expect.stringContaining(
                [
                  "",
                  "=== a.pdf",
                  "[#1] (page 1) Ja, das gilt.",
                  // Eine Nummer aus der Datei selbst sieht nicht aus wie eine von uns.
                  "[#2] (page 7) Höchstens fünf Quadratmeter, siehe [ #2] und [3].",
                  "",
                  "=== b.pdf",
                  "[#3] (page 2) Nein.",
                ].join("\n"),
              ),
            },
          ],
        },
        {
          type: "user_input",
          content: [
            {
              text: expect.stringContaining(
                "\n- vertrag.pdf: Ein Mietvertrag.",
              ),
            },
          ],
        },
        { type: "user_input", content: [{ text: "Wie lange?" }] },
        { type: "model_output", content: [{ text: "Kurz." }] },
        { type: "user_input", content: [{ text: "Mindestlohn?" }] },
        {
          type: "model_output",
          content: [{ text: "Diese Frage habe ich nicht beantwortet." }],
        },
        { type: "user_input", content: [{ text: "Und dort?" }] },
      ],
    },
  ]);
});

it("begrenzt die Länge der Antwort und zeigt, wo sie abbricht", async () => {
  const bodies = google(async () =>
    Response.json({
      id: "",
      status: "incomplete",
      steps: [
        {
          type: "model_output",
          content: [{ type: "text", text: "Ja, [#1] aber " }],
        },
      ],
    }),
  );
  await expect(ask()).resolves.toMatchObject({
    text: "Ja, aber …",
    citations: [{ start: 0, end: 3 }],
  });
  expect(bodies).toMatchObject([
    { generation_config: { max_output_tokens: 4096 } },
  ]);
});

it("macht aus den Nummern Zitate mit Datei, Seite und Text aus der eigenen Liste", async () => {
  google(
    says(
      { type: "text", text: "Für Übungen 🙂 gilt laut [12]:\n" },
      {
        type: "text",
        text: "- Es sind 5 m² [#2]. Das gilt [#1][#3], immer [#1, #2].\n- Ohne Beleg.",
      },
    ),
  );
  const { text, citations } = (await ask())!;
  // Nur unsere eigene Schreibweise verschwindet, eine Fußnote aus dem Dokument bleibt.
  expect(text).toBe(
    "Für Übungen 🙂 gilt laut [12]:\n- Es sind 5 m². Das gilt, immer.\n- Ohne Beleg.",
  );
  expect(
    citations.map(({ sourceId, page, start, end }) => [
      sourceId,
      page,
      text.slice(start, end),
    ]),
  ).toEqual([
    ["a", 7, "- Es sind 5 m²"],
    ["a", 1, ". Das gilt"],
    ["b", 2, ". Das gilt"],
    ["a", 1, ", immer"],
    ["a", 7, ", immer"],
  ]);
  expect(citations[0]!.quotedText).toBe(PASSAGES[1]!.text);
});

it("Nummern mit Komma dazwischen belegen dieselbe Aussage", async () => {
  google(says({ type: "text", text: "Es sind 5 m² [#1], [#2]." }));
  const { text, citations } = (await ask())!;
  expect(citations.map(({ start, end }) => text.slice(start, end))).toEqual([
    "Es sind 5 m²",
    "Es sind 5 m²,",
  ]);
});

it("Nummern, die es nicht gibt, fallen weg", async () => {
  google(says({ type: "text", text: "Ja [#0][#4]. Nein [#99, #3]." }));
  expect(await ask()).toMatchObject({
    text: "Ja. Nein.",
    citations: [{ sourceId: "b", page: 2 }],
  });
});

it("erkennt das Codewort für „steht nicht in den Quellen“", async () => {
  const bodies = google(says({ type: "text", text: "KEINE_PASSENDE_STELLE." }));
  await expect(ask()).resolves.toBeNull();
  expect(bodies).toHaveLength(1);
});

it("überlastet: genau ein neuer Versuch", async () => {
  const again = google(refuse(503), says(CITED));
  await expect(ask()).resolves.toMatchObject({ text: "Ja." });
  expect(again).toHaveLength(2);

  const never = google(refuse(503));
  await expect(ask()).rejects.toMatchObject({ failure: "overloaded" });
  expect(never).toHaveLength(2);
});

it("ohne ein einziges Zitat fragt es genau einmal nach", async () => {
  const bare = says({ type: "text", text: "Ja." });
  const again = google(bare, says(CITED));
  expect((await ask())?.citations).toHaveLength(1);
  expect(again).toHaveLength(2);

  const never = google(bare);
  expect((await ask())?.citations).toEqual([]);
  expect(never).toHaveLength(2);
});

it.each([
  ["Kontingent erschöpft", refuse(429), "limit"],
  ["Guthaben leer", refuse(402), "unavailable"],
  [
    "Ausgabenlimit erreicht",
    refuse(429, "Your project has exceeded its monthly spending cap."),
    "unavailable",
  ],
  ["Anfrage abgelehnt", refuse(400), "failed"],
  ["kein Netz", () => Promise.reject(new TypeError("fetch failed")), "failed"],
])("%s: kein neuer Versuch", async (_case, answer, failure) => {
  const bodies = google(answer);
  await expect(ask()).rejects.toMatchObject({ failure });
  expect(bodies).toHaveLength(1);
});

it("wartet nicht ewig, auch wenn der Abbruch nicht bei der Anfrage ankommt", async () => {
  google(() => new Promise(() => {}));
  await expect(ask(50)).rejects.toMatchObject({ failure: "timeout" });
});

it("ein Fehler im Log enthält weder Schlüssel noch Frage", async () => {
  google(refuse(400));
  const error = await ask().catch((error: unknown) => error);
  // So schreibt es console.error, mit allem, was das SDK an den Fehler hängt.
  const logged = format("Frage 1: keine Antwort", error);
  expect(logged).toContain("Antwortmodell: failed");
  expect(logged).not.toContain("schlüssel");
  expect(logged).not.toContain("Und dort?");
});
