import { describe, expect, it } from "vitest";

// Die Werte setzt scripts/check.sh aus der laufenden lokalen Supabase.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const apikey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

describe("lokale Supabase", () => {
  it.each([
    ["Auth", "/auth/v1/health"],
    ["Storage", "/storage/v1/status"],
    ["Datenbank-API", "/rest/v1/"],
  ])("%s antwortet", async (_dienst, pfad) => {
    const antwort = await fetch(`${url}${pfad}`, {
      headers: { apikey: apikey ?? "" },
    });
    expect(antwort.status).toBe(200);
  });
});
