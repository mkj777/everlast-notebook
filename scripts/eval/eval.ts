/**
 * Misst die Antworten der App gegen die echte Gemini API: Sind alle nötigen Dateien belegt, stimmen Seite und
 * Inhalt, und lehnt sie ab, was nicht in den Dateien steht? Benutzt den Code der App, nur Datenbank und
 * Storage sind im Arbeitsspeicher.
 *
 *   pnpm measure [--sets einstellen,messen,alt] [--runs 3] [--only id,id] [--thinking low]
 *                [--max-usd 0.5] [--out datei.json]
 *
 * Eine Frage kostet rund 0,3 Cent, die Zusammenfassungen und Vektoren der Dateien einmalig rund 8 Cent. Sie
 * bleiben in `.cache.json` liegen.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { answerQuestion } from "@/modules/conversation/application/ask-question";
import type { Answer } from "@/modules/conversation/domain/exchange";
import { GeminiAnswerModel } from "@/modules/conversation/infrastructure/gemini-answer-model";
import { embedFile } from "@/modules/retrieval/application/find-passages";
import type {
  Embedder,
  EmbeddedPassage,
} from "@/modules/retrieval/application/ports";
import { GeminiEmbedder } from "@/modules/retrieval/infrastructure/gemini-embedder";
import { MemoryPassages } from "@/modules/retrieval/infrastructure/memory-passages";
import type { StoredSource } from "@/modules/sources/application/ports";
import {
  excerptOf,
  parseSummary,
  type Summary,
} from "@/modules/sources/domain/summary";
import { GeminiSummaryModel } from "@/modules/sources/infrastructure/gemini-summary-model";
import { readCorpus } from "./corpus.ts";
import { watchCosts } from "./cost.ts";
import { loadApiKey } from "./key.ts";
import { readQuestions, type Question } from "./questions.ts";
import { judge } from "./judge.ts";
import { markdown, summarize, type Row } from "./report.ts";

const { values: args } = parseArgs({
  // `pnpm measure -- --runs 3` reicht auch die beiden Striche weiter.
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    sets: { type: "string", default: "messen,alt" },
    runs: { type: "string", default: "1" },
    only: { type: "string" },
    thinking: { type: "string", default: "medium" },
    "max-usd": { type: "string", default: "0.5" },
    out: { type: "string" },
  },
});
const PARALLEL = 12;

const costs = watchCosts(Number(args["max-usd"]));
const key = loadApiKey();
const gemini = new GeminiEmbedder(key);
const only = args.only?.split(",");
const questions = (await readQuestions(args.sets.split(","))).filter(
  ({ id }) => !only || only.includes(id),
);

const cachePath = new URL(".cache.json", import.meta.url);
const cache: {
  passages: Record<string, EmbeddedPassage[]>;
  summaries: Record<string, Summary>;
} = existsSync(cachePath)
  ? JSON.parse(readFileSync(cachePath, "utf8"))
  : { passages: {}, summaries: {} };

const corpus = await readCorpus();
const passages = new MemoryPassages();
const summaryModel = new GeminiSummaryModel(key);
await Promise.all(
  [...new Set(questions.flatMap(({ files }) => files))].map(async (id) => {
    const pages = corpus.get(id)!;
    cache.passages[id] ??= await embedFile(
      { filename: `${id}.pdf` },
      pages,
      gemini,
    );
    cache.summaries[id] ??= parseSummary(
      await summaryModel.summarize(excerptOf(pages.join("\n\n"))),
    )!;
    await passages.save(id, cache.passages[id]);
  }),
);
writeFileSync(cachePath, JSON.stringify(cache));

const sourceOf = (id: string): StoredSource => ({
  id,
  notebookId: "messung",
  filename: `${id}.pdf`,
  pageCount: corpus.get(id)!.length,
  state: { status: "ready" },
  createdAt: new Date(),
  processingStartedAt: null,
  path: id,
  document: null,
});

const model = new GeminiAnswerModel(
  key,
  undefined,
  args.thinking as "low" | "medium",
);
const unused = () => Promise.reject(new Error("Beim Messen nicht gebraucht"));

async function ask(
  question: Question,
): Promise<{ answer: Answer; ms: number }> {
  const start = Date.now();
  const { answer } = await answerQuestion(
    {
      id: 1_000,
      userId: "ich",
      notebookId: "messung",
      question: question.question,
    },
    {
      sources: {
        ownsNotebook: async () => true,
        list: async () => question.files.map(sourceOf),
        find: async (id) => sourceOf(id),
        add: unused,
      },
      summaries: {
        list: async () =>
          new Map(
            question.files.map((id) => [
              id,
              {
                startedAt: new Date(),
                state: { status: "ready" as const, ...cache.summaries[id]! },
              },
            ]),
          ),
      },
      own: { list: async () => question.history, clear: unused },
      records: { start: unused, finish: async () => {} },
      files: {
        read: unused,
        remove: unused,
        createUploadUrl: unused,
        createDownloadUrl: unused,
      },
      reader: { read: unused },
      embedder: gemini as Embedder,
      passages,
      passageRecords: passages,
      model,
    },
  );
  return { answer: answer!, ms: Date.now() - start };
}

const rows: Row[] = [];
const queue = Array.from({ length: Number(args.runs) }, (_, run) =>
  questions.map((question) => ({ question, run: run + 1 })),
).flat();
await Promise.all(
  Array.from({ length: PARALLEL }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const { question, run } = next;
      const { result, usd } = await costs.of(() => ask(question));
      rows.push({ ...judge(question, result.answer), run, ms: result.ms, usd });
    }
  }),
);
const order = new Map(questions.map(({ id }, index) => [id, index]));
rows.sort((a, b) => order.get(a.id)! - order.get(b.id)! || a.run - b.run);

for (const row of rows.filter(({ ok }) => !ok))
  console.log(
    `✗ ${row.id} (${row.run}): ${row.outcome}${row.files === false ? ", Datei fehlt" : ""}${row.pages === false ? ", Seite fehlt" : ""}${row.content === false ? ", Inhalt falsch" : ""}${row.language === false ? ", falsche Sprache" : ""}\n    [${row.cited.join(" ")}] ${row.text.replaceAll("\n", " ").slice(0, 300)}`,
  );
for (const { id, run, unsupported } of rows)
  if (unsupported?.length)
    console.log(`Zahl ohne Beleg: ${id} (${run}) ${unsupported.join(", ")}`);
console.log(`\n${markdown(summarize(rows, "group"))}\n`);
console.log(`${markdown(summarize(rows, "kind"))}\n`);
console.log(`Kosten dieses Laufs: ${costs.total().toFixed(3)} $`);
if (args.out)
  writeFileSync(
    args.out,
    `${JSON.stringify({ date: new Date().toISOString(), thinking: args.thinking, usd: costs.total(), rows }, null, 2)}\n`,
  );
