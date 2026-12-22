import { afterEach, expect, it, vi } from "vitest";
import { GeminiSearchIndex } from "./gemini-search-index";

afterEach(() => vi.unstubAllGlobals());

const json = (body: object, init?: ResponseInit) =>
  Response.json(body, {
    ...init,
    headers: { "x-goog-upload-url": "https://upload.test/1", ...init?.headers },
  });

/** Beantwortet Anfragen der Reihe nach, die letzte Antwort gilt für alle weiteren. */
function google(...answers: Array<() => Response | Promise<Response>>) {
  const fetch = vi.fn(
    async (...request: Parameters<typeof globalThis.fetch>) => {
      void request;
      return (answers.length > 1 ? answers.shift()! : answers[0]!)();
    },
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const importPdf = (index = new GeminiSearchIndex("schlüssel")) =>
  index.importPdf({
    store: "fileSearchStores/s",
    sourceId: "quelle-1",
    pdf: new Blob(["%PDF-"], { type: "application/pdf" }),
  });

const started = () => json({});
const uploaded = (operation: object) => () =>
  json(operation, { headers: { "x-goog-upload-status": "final" } });

it("schickt die source_id mit und wartet, bis das Dokument durchsuchbar ist", async () => {
  const name = "fileSearchStores/s/upload/operations/1";
  const fetch = google(started, uploaded({ name }), () =>
    json({ name, done: true, response: { documentName: "documents/1" } }),
  );
  await expect(importPdf()).resolves.toBe("documents/1");
  expect(fetch).toHaveBeenCalledTimes(3);
  expect(JSON.parse(String(fetch.mock.calls[0]![1]?.body))).toMatchObject({
    customMetadata: [{ key: "source_id", stringValue: "quelle-1" }],
  });
});

const refuse =
  (status: number, message = "Nein") =>
  () =>
    json({ error: { code: status, message } }, { status });
const SPENDING_CAP = "Your project has exceeded its monthly spending cap.";
const NO_CREDITS = "Your prepayment credits are depleted.";

it.each([
  ["Kontingent erschöpft", [refuse(429)], "limit"],
  ["Guthaben leer", [refuse(402)], "unavailable"],
  ["Ausgabenlimit erreicht", [refuse(429, SPENDING_CAP)], "unavailable"],
  [
    "Guthaben beim Verarbeiten aufgebraucht",
    [
      started,
      uploaded({ done: true, error: { code: 8, message: NO_CREDITS } }),
    ],
    "unavailable",
  ],
  [
    "Kontingent beim Verarbeiten erschöpft",
    [started, uploaded({ done: true, error: { code: 8 } })],
    "limit",
  ],
  [
    "Datei beim Verarbeiten abgelehnt",
    [started, uploaded({ done: true, error: { code: 3 } })],
    "failed",
  ],
  ["Google überlastet", [refuse(503)], "failed"],
  [
    "kein Netz",
    [() => Promise.reject(new TypeError("fetch failed"))],
    "failed",
  ],
])("%s", async (_case, answers, failure) => {
  google(...answers);
  await expect(importPdf()).rejects.toMatchObject({ failure });
});

it("wartet nicht ewig, auch wenn schon das Hochladen hängt", async () => {
  google(started, () => new Promise<Response>(() => {}));
  await expect(
    importPdf(new GeminiSearchIndex("schlüssel", 50)),
  ).rejects.toMatchObject({ failure: "timeout" });
});

it("Löschen ist auch dann erledigt, wenn es das Dokument nicht mehr gibt", async () => {
  google(refuse(404));
  const index = new GeminiSearchIndex("schlüssel");
  await expect(index.deleteDocument("documents/1")).resolves.toBeUndefined();
  google(refuse(503));
  await expect(index.deleteStore("fileSearchStores/s")).rejects.toMatchObject({
    failure: "failed",
  });
});
