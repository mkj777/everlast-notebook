/**
 * Räumt bei Google auf: Bis #63 hatte jedes Notebook einen Store bei Gemini File Search. Die App liest sie
 * nicht mehr. Ohne `--delete` zeigt der Befehl nur, was es gibt.
 *
 *   node --env-file=.env.local scripts/delete-file-search-stores.ts [--delete]
 *
 * Er sieht alle Stores, die zum Projekt des Schlüssels gehören, auch solche aus anderen Apps. Löschen lässt
 * sich nicht rückgängig machen. Die PDFs, Abschnitte, Antworten und Zitate der App liegen in Supabase und
 * bleiben, wie sie sind.
 */
import { parseArgs } from "node:util";
import { GoogleGenAI } from "@google/genai";

const { values: args } = parseArgs({
  options: { delete: { type: "boolean", default: false } },
});
const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) throw new Error("GEMINI_API_KEY fehlt");
const { fileSearchStores } = new GoogleGenAI({
  apiKey,
  httpOptions: { timeout: 20_000 },
});

const stores = [];
for await (const store of await fileSearchStores.list()) stores.push(store);
let failed = 0;
for (const { name, displayName, createTime, activeDocumentsCount } of stores) {
  const label = `${name} vom ${createTime?.slice(0, 10)}, Dateien: ${activeDocumentsCount ?? 0}${displayName ? `, „${displayName}“` : ""}`;
  if (!args.delete) {
    console.log(label);
    continue;
  }
  try {
    await fileSearchStores.delete({ name: name!, config: { force: true } });
    console.log(`gelöscht: ${label}`);
  } catch (error) {
    failed++;
    console.error(`NICHT gelöscht: ${label}: ${(error as Error).message}`);
  }
}
console.log(
  args.delete
    ? `${stores.length - failed} von ${stores.length} Stores gelöscht.`
    : `${stores.length} Stores. Nichts gelöscht, das macht erst --delete.`,
);
if (failed > 0) process.exitCode = 1;
