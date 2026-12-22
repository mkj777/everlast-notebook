// Bricht den Build ab, wenn etwas Geheimes in Dateien steht, die der Browser bekommt. Läuft in
// `pnpm build`, also auch auf Vercel. Dort sind die echten Schlüssel gesetzt, und ein Fund
// verhindert das Deployment.
import { globSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** JavaScript für den Browser und die vorab gerenderten Seiten. */
const CLIENT_FILES = [
  ".next/static/**/*.*",
  ".next/server/app/**/*.{html,rsc,body}",
];

/** Schlüssel, die jemand fest in den Code geschrieben hat. */
const KEY_FORMATS = {
  "geheimer Supabase-Schlüssel": /sb_secret_[\w-]{20,}/,
  "Google-API-Schlüssel": /AIza[\w-]{35}|\bAQ\.[\w-]{30,}/,
};

/** Alle Variablen aus .env.example, die nicht ausdrücklich öffentlich sind. */
export function secretNames(envExample: string): string[] {
  return [...envExample.matchAll(/^(\w+)=/gm)]
    .map((match) => match[1]!)
    .filter((name) => !name.startsWith("NEXT_PUBLIC_"));
}

/** Beschreibt die Funde, ohne einen Wert zu nennen: Die Ausgabe landet in öffentlichen Logs. */
export function findSecrets(
  text: string,
  names: string[],
  env: Record<string, string | undefined>,
): string[] {
  const found: string[] = [];
  for (const name of names) {
    // Der Name allein verrät nichts, zeigt aber, dass Server-Code im Browser gelandet ist.
    if (text.includes(name)) found.push(`Name von ${name}`);
    const value = env[name];
    if (value && text.includes(value)) found.push(`Wert von ${name}`);
  }
  for (const [label, format] of Object.entries(KEY_FORMATS))
    if (format.test(text)) found.push(label);
  return found;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const names = secretNames(readFileSync(".env.example", "utf8"));
  const files = globSync(CLIENT_FILES);
  if (names.length === 0 || !files.some((file) => file.endsWith(".js")))
    throw new Error("Nichts zu prüfen: .env.example oder der Build fehlt.");

  const findings = files.flatMap((file) =>
    findSecrets(readFileSync(file, "utf8"), names, process.env).map(
      (finding) => `${file}: ${finding}`,
    ),
  );
  if (findings.length > 0) {
    console.error(`Geheimes im Client-Bundle:\n${findings.join("\n")}`);
    process.exit(1);
  }
  console.log(`Client-Bundle ohne Geheimnisse (${files.length} Dateien).`);
}
