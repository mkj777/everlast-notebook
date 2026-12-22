import { afterEach, expect, test, vi } from "vitest";
import { touchDatabase } from "@/modules/notebooks/infrastructure/supabase-keep-alive";
import { POST } from "@/app/api/keep-alive/route";

afterEach(() => vi.unstubAllEnvs());

test("die Abfrage erreicht die Datenbank", async () => {
  await expect(touchDatabase()).resolves.toBeUndefined();
});

test("ein Fehler bleibt nicht unbemerkt", async () => {
  vi.stubEnv("SUPABASE_SECRET_KEY", "falsch");
  await expect(touchDatabase()).rejects.toThrow();
});

test("ein Aufruf, der nicht vom Zeitplan kommt, wird abgelehnt", async () => {
  const request = new Request("http://localhost/api/keep-alive", {
    method: "POST",
  });
  expect((await POST(request)).status).toBe(400);
});
