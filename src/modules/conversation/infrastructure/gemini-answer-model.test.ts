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
      steps: [{ type: "file_search_call" }, { type: "model_output", content }],
    });
const CITED = {
  type: "text",
  text: "Ja.",
  annotations: [
    {
      type: "file_citation",
      page_number: 1,
      source: "Ja, das gilt.",
      custom_metadata: { source_id: "a" },
    },
  ],
};
const refuse =
  (status: number, message = "Nein") =>
  async () =>
    Response.json({ error: { code: status, message } }, { status });

const ask = (answerMs = 5_000) =>
  new GeminiAnswerModel("schlüssel", { answerMs, retryAfterMs: 1 }).answer({
    store: "fileSearchStores/s",
    sourceIds: ["a", "b"],
    overview: "- vertrag.pdf: Ein Mietvertrag.",
    turns: [
      { role: "user", text: "Wie lange?" },
      { role: "assistant", text: "Kurz." },
      { role: "user", text: "Mindestlohn?" },
      { role: "assistant", text: null },
      { role: "user", text: "Und dort?" },
    ],
  });

const bytes = (text: string) => new TextEncoder().encode(text).length;

it("sucht nur im Store des Notebooks, nur in den genannten Quellen und speichert nichts bei Google", async () => {
  const bodies = google(says(CITED));
  await ask();
  expect(bodies).toMatchObject([
    {
      store: false,
      tools: [
        {
          type: "file_search",
          file_search_store_names: ["fileSearchStores/s"],
          metadata_filter: 'source_id="a" OR source_id="b"',
        },
      ],
      input: [
        // Aus fremdem Text entstanden, deshalb nie in `system_instruction`.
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
        { type: "model_output", content: [{ ...CITED, text: "Ja, aber " }] },
      ],
    }),
  );
  await expect(ask()).resolves.toMatchObject({ text: "Ja, aber …" });
  expect(bodies).toMatchObject([
    { generation_config: { max_output_tokens: 4096 } },
  ]);
});

it("rechnet Bytes in Zeichen um, auch mit Umlauten, Emojis und mehreren Blöcken", async () => {
  const first = "Für Übungen 🙂 gilt: ";
  const before = "Die Größe 🏳️‍🌈 beträgt ";
  const claim = "höchstens 5 m²";
  google(
    says(
      { type: "text", text: first },
      {
        type: "text",
        text: `${before}${claim}.`,
        annotations: [
          {
            type: "file_citation",
            start_index: bytes(before),
            end_index: bytes(before + claim),
            page_number: 7,
            source: "Höchstens fünf Quadratmeter.",
            custom_metadata: { source_id: "a" },
          },
          { type: "url_citation", url: "https://example.com", end_index: 3 },
        ],
      },
    ),
  );
  const found = await ask();
  expect(found?.citations).toMatchObject([
    { sourceId: "a", page: 7, quotedText: "Höchstens fünf Quadratmeter." },
  ]);
  const { start, end } = found!.citations[0]!;
  expect(found!.text.slice(start, end)).toBe(claim);
});

it("fehlende Angaben machen ein Zitat ungültig, aber nicht kaputt", async () => {
  google(
    says({
      type: "text",
      text: "Ja.",
      annotations: [
        { type: "file_citation", custom_metadata: { source_id: 5 } },
      ],
    }),
  );
  expect((await ask())?.citations).toEqual([
    { sourceId: null, page: null, quotedText: "", start: 0, end: 3 },
  ]);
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
