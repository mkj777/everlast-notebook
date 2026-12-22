import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, expect, it, vi } from "vitest";
import { FileSearchStores } from "./file-search-stores";

afterEach(() => vi.unstubAllGlobals());

const stores = new FileSearchStores({} as SupabaseClient, "schlüssel");

function google(status: number, message: string) {
  const fetch = vi.fn(async (url: string, init: RequestInit) => {
    void [url, init];
    return Response.json({ error: { code: status, message } }, { status });
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

it.each([
  [404, "fileSearchStores/a not found."],
  [403, "You do not have permission to access a or it may not exist."],
])("was bei Google schon fehlt, gilt als gelöscht: %i", async (...answer) => {
  const fetch = google(...answer);
  await stores.deleteStore("fileSearchStores/a");
  await stores.deleteDocument("fileSearchStores/a/documents/b");
  expect(
    fetch.mock.calls.map(([url, { method }]) => [
      method,
      new URL(url).pathname.replace(/^\/\w+/, ""),
      new URL(url).searchParams.get("force"),
    ]),
  ).toEqual([
    ["DELETE", "/fileSearchStores/a", "true"],
    ["DELETE", "/fileSearchStores/a/documents/b", "true"],
  ]);
});

it.each([
  [403, "Your API key was reported as leaked."],
  [500, "Internal error"],
])("andere Fehler bleiben Fehler: %i", async (...answer) => {
  google(...answer);
  await expect(stores.deleteStore("fileSearchStores/a")).rejects.toThrow();
  await expect(stores.deleteDocument("documents/b")).rejects.toThrow();
});
