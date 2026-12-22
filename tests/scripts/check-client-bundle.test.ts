import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { findSecrets, secretNames } from "../../scripts/check-client-bundle";

const NAMES = ["SUPABASE_SECRET_KEY", "GEMINI_API_KEY"];

test("geheim ist in .env.example alles ohne NEXT_PUBLIC_", () => {
  expect(secretNames(readFileSync(".env.example", "utf8"))).toEqual(NAMES);
});

test("findet Werte, Namen und fest eingetragene Schlüssel, ohne sie zu nennen", () => {
  const env = { SUPABASE_SECRET_KEY: "ein-geheimer-wert" };
  expect(findSecrets('a="ein-geheimer-wert"', NAMES, env)).toEqual([
    "Wert von SUPABASE_SECRET_KEY",
  ]);
  expect(findSecrets("process.env.GEMINI_API_KEY", NAMES, env)).toEqual([
    "Name von GEMINI_API_KEY",
  ]);
  expect(findSecrets(`"sb_secret_${"x".repeat(31)}"`, NAMES, {})).toEqual([
    "geheimer Supabase-Schlüssel",
  ]);
  expect(findSecrets(`"AIza${"x".repeat(35)}"`, NAMES, {})).toEqual([
    "Google-API-Schlüssel",
  ]);
});

test("meldet öffentliche Werte und leere Variablen nicht", () => {
  const text = 'startsWith("sb_secret_"); key="sb_publishable_abc"';
  expect(findSecrets(text, NAMES, { GEMINI_API_KEY: "" })).toEqual([]);
});
