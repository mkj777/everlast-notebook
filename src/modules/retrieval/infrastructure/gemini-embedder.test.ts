import { afterEach, expect, it, vi } from "vitest";
import { DIMENSIONS, GeminiEmbedder } from "./gemini-embedder";

afterEach(() => vi.unstubAllGlobals());

const options = { timeout: 1_000, retryOptions: { attempts: 1 } };
const embedder = (timeout = 1_000) =>
  new GeminiEmbedder("schlüssel", {
    patient: { ...options, timeout },
    quick: options,
  });

type Body = {
  requests: {
    taskType: string;
    outputDimensionality: number;
    content: { parts: { text: string }[] };
  }[];
};

/** Der Vektor beginnt mit der Zahl aus dem Text. Spätere Anfragen antworten zuerst. */
function google(answer?: () => Response | Promise<Response>) {
  const bodies: Body[] = [];
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as Body;
    bodies.push(body);
    if (answer) return answer();
    await new Promise((resolve) => setTimeout(resolve, 20 / bodies.length));
    return Response.json({
      embeddings: body.requests.map(({ content }) => ({
        values: [
          Number(/\d+$/.exec(content.parts[0]!.text)),
          ...Array(DIMENSIONS - 1).fill(0),
        ],
      })),
    });
  });
  return bodies;
}

it("teilt viele Texte auf und behält ihre Reihenfolge", async () => {
  const bodies = google();
  const texts = Array.from({ length: 250 }, (_, index) => `Text ${index}`);
  const vectors = await embedder().embedPassages("handbuch.pdf", texts);
  expect(vectors.map(([first]) => first)).toEqual(texts.map((_, i) => i));
  expect(bodies.map(({ requests }) => requests.length)).toEqual([100, 100, 50]);
  expect(bodies[0]!.requests[0]).toMatchObject({
    taskType: "RETRIEVAL_DOCUMENT",
    outputDimensionality: DIMENSIONS,
    content: { parts: [{ text: "handbuch.pdf\nText 0" }] },
  });
});

it("eine Frage ist als Frage gekennzeichnet", async () => {
  const bodies = google();
  await embedder().embedQuestions(["Frage 1"]);
  expect(bodies[0]!.requests[0]).toMatchObject({
    taskType: "RETRIEVAL_QUERY",
    content: { parts: [{ text: "Frage 1" }] },
  });
});

const refuse =
  (status: number, message = "Nein") =>
  () =>
    Response.json({ error: { code: status, message } }, { status });

it.each([
  ["Kontingent erschöpft", refuse(429), "limit"],
  ["Guthaben leer", refuse(402), "unavailable"],
  [
    "Ausgabenlimit erreicht",
    refuse(429, "Your project has exceeded its monthly spending cap."),
    "unavailable",
  ],
  ["Google überlastet", refuse(503), "failed"],
  ["zu wenige Vektoren", () => Response.json({ embeddings: [] }), "failed"],
  ["kein Netz", () => Promise.reject(new TypeError("fetch failed")), "failed"],
])("%s", async (_case, answer, failure) => {
  google(answer);
  await expect(
    embedder().embedPassages("a.pdf", ["Text 1"]),
  ).rejects.toMatchObject({ failure });
});

it("wartet nicht ewig", async () => {
  vi.stubGlobal(
    "fetch",
    (_url: string, { signal }: RequestInit) =>
      new Promise((_resolve, reject) =>
        signal!.addEventListener("abort", () => reject(signal!.reason)),
      ),
  );
  await expect(
    embedder(50).embedPassages("a.pdf", ["Text 1"]),
  ).rejects.toMatchObject({ failure: "timeout" });
});
