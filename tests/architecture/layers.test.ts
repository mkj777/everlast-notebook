import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import type { ICruiseResult } from "dependency-cruiser";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Prüft die Regel selbst: Ein kleines Projekt mit absichtlich falschen Importen läuft
// durch dieselbe Konfiguration, die scripts/check.sh auf src/ anwendet.

const VERBOTEN = [
  {
    fall: "Fachschicht importiert Next.js",
    datei: "src/modules/notebooks/domain/next.ts",
    code: 'import { NextResponse } from "next/server"; export default NextResponse;',
    regel: "domain-ist-rein",
  },
  {
    fall: "Fachschicht importiert React",
    datei: "src/modules/notebooks/domain/react.ts",
    code: 'import { useState } from "react"; export default useState;',
    regel: "domain-ist-rein",
  },
  {
    fall: "Fachschicht importiert nur einen Typ von Supabase",
    datei: "src/modules/notebooks/domain/supabase.ts",
    code: 'import type { SupabaseClient } from "@supabase/supabase-js"; export type Db = SupabaseClient;',
    regel: "domain-ist-rein",
  },
  {
    fall: "Fachschicht importiert das KI-SDK",
    datei: "src/modules/retrieval/domain/gemini.ts",
    code: 'import { GoogleGenAI } from "@google/genai"; export default GoogleGenAI;',
    regel: "domain-ist-rein",
  },
  {
    fall: "Fachschicht importiert Infrastruktur über den Alias @/",
    datei: "src/modules/notebooks/domain/infrastructure.ts",
    code: 'import { adapter } from "@/modules/notebooks/infrastructure/adapter"; export default adapter;',
    regel: "domain-ist-rein",
  },
  {
    fall: "Anwendungsfall importiert Infrastruktur statt eines Ports",
    datei: "src/modules/notebooks/application/infrastructure.ts",
    code: 'import { adapter } from "../infrastructure/adapter"; export default adapter;',
    regel: "application-nur-ueber-ports",
  },
  {
    fall: "Anwendungsfall greift in die Fachschicht eines anderen Fachbereichs",
    datei: "src/modules/sources/application/fremde-domain.ts",
    code: 'import { titel } from "../../notebooks/domain/titel"; export default titel;',
    regel: "application-nur-ueber-ports",
  },
  {
    fall: "Adapter importiert eine UI-Komponente",
    datei: "src/modules/notebooks/infrastructure/ui.ts",
    code: 'import { Button } from "@/components/button"; export default Button;',
    regel: "infrastructure-kennt-keine-oberflaeche",
  },
  {
    fall: "Adapter importiert den Adapter eines anderen Fachbereichs",
    datei: "src/modules/sources/infrastructure/fremder-adapter.ts",
    code: 'import { adapter } from "../../notebooks/infrastructure/adapter"; export default adapter;',
    regel: "infrastructure-nutzt-andere-nur-ueber-application",
  },
  {
    fall: "Adapter greift in die Fachschicht eines anderen Fachbereichs",
    datei: "src/modules/sources/infrastructure/fremde-domain.ts",
    code: 'import { titel } from "../../notebooks/domain/titel"; export default titel;',
    regel: "infrastructure-nutzt-andere-nur-ueber-application",
  },
  {
    fall: "UI-Komponente importiert einen Adapter",
    datei: "src/components/liste.tsx",
    code: 'import { adapter } from "@/modules/notebooks/infrastructure/adapter"; export default adapter;',
    regel: "adapter-nur-in-app-verdrahten",
  },
  {
    fall: "Datei liegt neben den Schichten",
    datei: "src/modules/notebooks/helfer.ts",
    code: 'import { titel } from "./domain/titel"; export default titel;',
    regel: "keine-datei-ausserhalb-der-schichten",
  },
  {
    fall: "Import einer Datei neben den Schichten, die selbst nichts importiert",
    datei: "src/app/typen.ts",
    code: 'import type { Typ } from "@/modules/notebooks/types"; export type T = Typ;',
    regel: "kein-import-ausserhalb-der-schichten",
  },
  {
    fall: "Datei ohne jeden Import liegt neben den Schichten",
    datei: "src/modules/notebooks/konstanten.ts",
    code: "export const grenze = 1;",
    regel: "keine-verwaiste-datei-ausserhalb-der-schichten",
  },
];

const ERLAUBT = {
  "src/modules/notebooks/types.ts": "export type Typ = string;",
  "src/modules/notebooks/domain/titel.ts": 'export const titel = "Titel";',
  "src/modules/notebooks/application/anlegen.ts":
    'import { titel } from "../domain/titel"; export const anlegen = () => titel;',
  "src/modules/sources/application/hochladen.ts":
    'import { anlegen } from "@/modules/notebooks/application/anlegen"; export default anlegen;',
  "src/modules/notebooks/infrastructure/adapter.ts":
    'import { createClient } from "@supabase/supabase-js"; import { titel } from "../domain/titel"; export const adapter = [createClient, titel];',
  "src/modules/sources/infrastructure/ueber-application.ts":
    'import { anlegen } from "../../notebooks/application/anlegen"; export default anlegen;',
  "src/components/button.tsx": "export const Button = () => null;",
  "src/app/page.tsx":
    'import { adapter } from "@/modules/notebooks/infrastructure/adapter"; import { anlegen } from "@/modules/notebooks/application/anlegen"; export default [adapter, anlegen];',
};

const root = resolve(import.meta.dirname, "../..");
let projekt: string;
let verstoesse: { datei: string; regel: string }[];

beforeAll(() => {
  projekt = mkdtempSync(join(tmpdir(), "schichten-"));
  cpSync(join(root, "tsconfig.json"), join(projekt, "tsconfig.json"));
  const dateien = {
    ...ERLAUBT,
    ...Object.fromEntries(VERBOTEN.map(({ datei, code }) => [datei, code])),
  };
  for (const [datei, code] of Object.entries(dateien)) {
    mkdirSync(dirname(join(projekt, datei)), { recursive: true });
    writeFileSync(join(projekt, datei), code);
  }

  const ausgabe = execFileSync(
    process.execPath,
    [
      join(root, "node_modules/dependency-cruiser/bin/dependency-cruiser.mjs"),
      "--config",
      join(root, ".dependency-cruiser.mjs"),
      "--output-type",
      "json",
      "src",
    ],
    { cwd: projekt, encoding: "utf8" },
  );
  const { summary } = JSON.parse(ausgabe) as ICruiseResult;
  verstoesse = summary.violations.map(({ from, rule }) => ({
    datei: from,
    regel: rule.name,
  }));
});

afterAll(() => rmSync(projekt, { recursive: true, force: true }));

describe("Schichtgrenzen", () => {
  it.each(VERBOTEN)("verboten: $fall", ({ datei, regel }) => {
    expect(verstoesse).toContainEqual({ datei, regel });
  });

  it("meldet erlaubte Importe nicht", () => {
    const gemeldet = new Set(verstoesse.map(({ datei }) => datei));
    expect([...gemeldet].sort()).toEqual(
      VERBOTEN.map(({ datei }) => datei).sort(),
    );
  });
});
