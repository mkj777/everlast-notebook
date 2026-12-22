/**
 * Misst Gemini File Search gegen die echte API: Import, Zitate mit Seite, „keine passende Stelle“, Löschen.
 *
 *   npm run eval -- [--variants gemini-3.5-flash-lite:text,gemini-helium:json] [--only id,id] [--chunk 200] [--out datei.json]
 *                  [--sets questions,judgement] [--runs 3] [--prompt datei.txt] [--no-overview]
 *
 * Kostet je Variante und Lauf einen Modellaufruf pro Frage (16 in `questions`, 29 in `judgement`, 12 in
 * `overview`), dazu fünf für die Zusammenfassungen und einen für die Löschprüfung. `--prompt` misst einen anderen Prompt als den der App.
 */
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import {
  ai,
  ask,
  importPdf,
  limits,
  summarizePdf,
  type Answer,
  type Mode,
  type Turn,
} from "./gemini.ts";
import { overviewOf } from "../../src/modules/conversation/domain/overview.ts";
import { locate, readPdf } from "./pages.ts";

type Question = {
  id: string;
  kind: string;
  question: string;
  history?: Turn[];
  /** Nur in diesen Dateien suchen, wie in einem Notebook, das nichts anderes enthält. */
  files?: string[];
  /** `null`: gehört abgelehnt. Ohne `pages` zählt jedes Zitat aus der Datei. `never` darf nicht vorkommen. */
  expected: {
    source: string;
    pages?: number[];
    answer?: string;
    never?: string;
  } | null;
};
type Row = {
  variant: string;
  run: number;
  id: string;
  kind: string;
  error?: string;
  ok: boolean;
  answerOk: boolean | null;
} & Partial<Pick<Answer, "found" | "text" | "tokens" | "ms" | "retries">> & {
    okWithNext?: boolean;
    cited?: string[];
    citedRight?: number;
    textFound?: number[];
    excerpts?: string[];
  };

const { values: args } = parseArgs({
  options: {
    variants: { type: "string", default: "gemini-3.5-flash-lite:text" },
    only: { type: "string" },
    out: { type: "string" },
    chunk: { type: "string" },
    concurrency: { type: "string", default: "8" },
    sets: { type: "string", default: "questions,judgement,overview" },
    runs: { type: "string", default: "1" },
    prompt: { type: "string" },
    "no-overview": { type: "boolean", default: false },
  },
});
const FIXTURES = join(import.meta.dirname, "../../tests/fixtures/retrieval");
const LONG_SOURCES = ["bdsg", "nist-csf", "ragas"];
const SOURCES = [...LONG_SOURCES, "testaufgabe", "angebot"];
const runs = Number(args.runs);
const prompt = args.prompt && (await readFile(args.prompt, "utf8")).trim();
const variants = args.variants.split(",").map((name) => {
  const [model, mode] = name.split(":") as [string, Mode];
  if (mode !== "text" && mode !== "json")
    throw new Error(`Variante ${name}: erwartet modell:text oder modell:json`);
  return { name, model, mode };
});
const only = args.only?.split(",");
const questions = (
  await Promise.all(
    args.sets
      .split(",")
      .map(
        async (set) =>
          JSON.parse(
            await readFile(join(FIXTURES, `${set}.json`), "utf8"),
          ) as Question[],
      ),
  )
)
  .flat()
  .filter((question) => !only || only.includes(question.id));
const pdfs = Object.fromEntries(
  await Promise.all(
    SOURCES.map(
      async (id) => [id, await readPdf(join(FIXTURES, `${id}.pdf`))] as const,
    ),
  ),
);

function check(name: string, ok: boolean, detail = "") {
  console.log(`${ok ? "OK    " : "FEHLER"} ${name}${detail && `: ${detail}`}`);
  if (!ok) process.exitCode = 1;
}

async function evaluate(
  store: string,
  variant: (typeof variants)[number],
  question: Question,
  run: number,
): Promise<Row> {
  const base = {
    variant: variant.name,
    run,
    id: question.id,
    kind: question.kind,
  };
  try {
    const answer = await ask(
      store,
      variant.model,
      variant.mode,
      question.question,
      question.history ?? [],
      question.files ?? LONG_SOURCES,
      overview(question.files ?? LONG_SOURCES),
      prompt || undefined,
    );
    const { expected } = question;
    const right = answer.citations.filter(
      (c) =>
        c.sourceId === expected?.source &&
        (expected.pages?.includes(c.page ?? 0) ?? true),
    );
    const places = answer.citations.map((c) =>
      locate(c.text, c.page ?? 0, pdfs[c.sourceId]?.pages ?? []),
    );
    const nextRight = answer.citations.some(
      (c, i) =>
        places[i]!.spillsOver &&
        c.sourceId === expected?.source &&
        expected.pages?.includes((c.page ?? 0) + 1),
    );
    return {
      ...base,
      // Richtig: Mindestens ein Zitat trifft die erwartete Seite, oder themenfremd wird als solches erkannt.
      ok: expected ? answer.found && right.length > 0 : !answer.found,
      okWithNext: expected
        ? answer.found && (right.length > 0 || nextRight)
        : !answer.found,
      answerOk: expected
        ? new RegExp(expected.answer ?? "", "is").test(answer.text) &&
          !(expected.never && new RegExp(expected.never, "i").test(answer.text))
        : null,
      found: answer.found,
      text: answer.text,
      cited: answer.citations.map((c) => `${c.sourceId}:${c.page}`),
      citedRight: right.length,
      textFound: places.map((place) => place.found),
      excerpts: answer.citations.map((c) => c.text),
      tokens: answer.tokens,
      ms: answer.ms,
      retries: answer.retries,
    };
  } catch (error) {
    return {
      ...base,
      ok: false,
      answerOk: null,
      error: String((error as Error).message).slice(0, 600),
    };
  }
}

async function runVariant(
  store: string,
  variant: (typeof variants)[number],
): Promise<Row[]> {
  const rows: Row[] = [];
  const queue = Array.from({ length: runs }, (_, run) =>
    questions.map((question) => ({ question, run: run + 1 })),
  ).flat();
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift())
      rows.push(await evaluate(store, variant, next.question, next.run));
  };
  await Promise.all(Array.from({ length: Number(args.concurrency) }, worker));
  const order = questions.map(({ id }) => id);
  return rows.sort(
    (a, b) => order.indexOf(a.id) - order.indexOf(b.id) || a.run - b.run,
  );
}

const share = (hit: number, all: number) => (all ? `${hit}/${all}` : "–");
const median = (list: number[]) =>
  list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;

/** Je Art: Antwort mit Zitat und ohne Verstoß, oder zu Recht abgelehnt. */
function byKind(name: string, all: Row[]) {
  return [...new Set(all.map((row) => row.kind))].map((kind) => {
    const rows = all.filter((row) => row.kind === kind);
    return {
      Variante: name,
      Art: kind,
      "wie erwartet": share(
        rows.filter((row) => row.ok && row.answerOk !== false).length,
        rows.length,
      ),
      Fehler: rows.filter((row) => row.error).length,
    };
  });
}

/** Nur die Fragen mit erwarteter Seite und die themenfremden dazu, damit alte und neue Läufe vergleichbar sind. */
function summarize(name: string, results: Row[]) {
  const paged = new Set(
    questions.filter((q) => q.expected?.pages).map(({ id }) => id),
  );
  const all = results.filter(
    (row) => paged.has(row.id) || row.kind === "themenfremd",
  );
  const rows = all.filter((row) => !row.error);
  const inScope = rows.filter((row) => paged.has(row.id));
  const off = rows.filter((row) => row.kind === "themenfremd");
  const cited = inScope.flatMap((row) => row.cited ?? []);
  const textFound = rows.flatMap((row) => row.textFound ?? []);
  return {
    Variante: name,
    "richtige Seite zitiert": share(
      inScope.filter((row) => row.ok).length,
      inScope.length,
    ),
    "Seite oder Folgeseite": share(
      inScope.filter((row) => row.okWithNext).length,
      inScope.length,
    ),
    "Antwort richtig": share(
      inScope.filter((row) => row.answerOk).length,
      inScope.length,
    ),
    "ohne Zitat": share(
      inScope.filter((row) => !row.cited?.length).length,
      inScope.length,
    ),
    "Zitate auf erwarteter Seite": share(
      inScope.reduce((sum, row) => sum + (row.citedRight ?? 0), 0),
      cited.length,
    ),
    "themenfremd erkannt": share(
      off.filter((row) => row.ok).length,
      off.length,
    ),
    "Zitattext dort gefunden (Median)": `${Math.round(median(textFound) * 100)} %`,
    "Median s": (median(rows.map((row) => row.ms ?? 0)) / 1000).toFixed(1),
    "Median Tokens": median(rows.map((row) => row.tokens ?? 0)),
    Fehler: all.length - rows.length,
  };
}

const markdown = (rows: Record<string, unknown>[]) => {
  const keys = Object.keys(rows[0] ?? {});
  return [
    keys,
    keys.map(() => "---"),
    ...rows.map((row) => keys.map((key) => row[key])),
  ]
    .map((line) => `| ${line.join(" | ")} |`)
    .join("\n");
};

/** Wie in der App: Jede Datei wird einmal zusammengefasst, und jede Frage bekommt den Überblick mit. */
const summaries = args["no-overview"]
  ? {}
  : Object.fromEntries(
      await Promise.all(
        SOURCES.map(
          async (id) => [id, await summarizePdf(pdfs[id]!.text)] as const,
        ),
      ),
    );
for (const [id, { title, summary, tokens, ms }] of Object.entries(summaries))
  console.log(
    `${id} (${tokens} Tokens, ${(ms / 1000).toFixed(1)} s) „${title}“, ${summary.topic}: ${summary.text}`,
  );
const overview = (files: string[]) =>
  args["no-overview"]
    ? ""
    : overviewOf(
        files.map((id) => ({
          filename: `${id}.pdf`,
          summary: summaries[id]?.summary,
        })),
      );

const store = (
  await ai.fileSearchStores.create({ config: { displayName: "everlast-eval" } })
).name!;
try {
  const imports = await Promise.all(
    SOURCES.map(async (id) => ({
      id,
      ...(await importPdf(
        store,
        id,
        join(FIXTURES, `${id}.pdf`),
        args.chunk ? Number(args.chunk) : undefined,
      )),
    })),
  );
  check(
    "Import",
    imports.length === SOURCES.length,
    imports.map((i) => `${i.id} ${(i.ms / 1000).toFixed(1)} s`).join(", "),
  );

  const results = await Promise.all(
    variants.map((variant) => runVariant(store, variant)),
  );
  const rows = results.flat();
  console.log(
    `\n${markdown(
      rows.map((row) => ({
        Variante: row.variant,
        Frage: row.id,
        Lauf: row.run,
        "": row.error
          ? "FEHLER"
          : row.ok
            ? "ok"
            : row.okWithNext
              ? "Folgeseite"
              : "falsch",
        "Antwort ok": row.answerOk ?? "–",
        Zitate: row.error ?? [...new Set(row.cited)].join(" "),
        s: ((row.ms ?? 0) / 1000).toFixed(1),
      })),
    )}\n\n${markdown(variants.map((variant, i) => summarize(variant.name, results[i]!)))}\n\n${markdown(variants.flatMap((variant, i) => byKind(variant.name, results[i]!)))}\n`,
  );
  for (const limit of limits) console.log(`Limit erreicht: ${limit}`);
  if (args.out)
    await writeFile(
      args.out,
      `${JSON.stringify({ date: new Date().toISOString(), imports: imports.map(({ id, ms }) => ({ id, ms })), summaries, rows }, null, 2)}\n`,
    );

  // Löschen: Nach dem Entfernen eines Dokuments darf es keine Zitate mehr liefern.
  const gone = imports.find((entry) => entry.id === "ragas")!;
  await ai.fileSearchStores.documents.delete({
    name: gone.document,
    config: { force: true },
  });
  const after = await ask(
    store,
    variants[0]!.model,
    "text",
    "Welchen Wert erreicht Ragas bei Faithfulness auf WikiEval?",
    [],
    LONG_SOURCES,
    "",
  );
  check(
    "Dokument gelöscht, keine Zitate mehr daraus",
    !after.citations.some((c) => c.sourceId === "ragas"),
    `found=${after.found}`,
  );
} finally {
  await ai.fileSearchStores.delete({ name: store, config: { force: true } });
  const status = await ai.fileSearchStores.get({ name: store }).then(
    () => "existiert noch",
    (error) => `HTTP ${error.status}`,
  );
  check("Store gelöscht", status !== "existiert noch", status);
}
