/**
 * Misst Gemini File Search gegen die echte API: Import, Zitate mit Seite, „keine passende Stelle“, Löschen.
 *
 *   npm run eval -- [--variants gemini-3.5-flash-lite:text,gemini-helium:json] [--only id,id] [--chunk 200] [--out datei.json]
 *
 * Kostet je Variante 16 Modellaufrufe plus einen für die Löschprüfung.
 */
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import {
  ai,
  ask,
  importPdf,
  limits,
  type Answer,
  type Mode,
  type Turn,
} from "./gemini.ts";
import { locate, readPages } from "./pages.ts";

type Question = {
  id: string;
  kind: string;
  question: string;
  history?: Turn[];
  expected: { source: string; pages: number[]; answer: string } | null;
};
type Row = {
  variant: string;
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
    concurrency: { type: "string", default: "4" },
  },
});
const FIXTURES = join(import.meta.dirname, "../../tests/fixtures/retrieval");
const SOURCES = ["bdsg", "nist-csf", "ragas"];
const variants = args.variants.split(",").map((name) => {
  const [model, mode] = name.split(":") as [string, Mode];
  if (mode !== "text" && mode !== "json")
    throw new Error(`Variante ${name}: erwartet modell:text oder modell:json`);
  return { name, model, mode };
});
const only = args.only?.split(",");
const questions = (
  JSON.parse(
    await readFile(join(FIXTURES, "questions.json"), "utf8"),
  ) as Question[]
).filter((question) => !only || only.includes(question.id));
const pages = Object.fromEntries(
  await Promise.all(
    SOURCES.map(
      async (id) => [id, await readPages(join(FIXTURES, `${id}.pdf`))] as const,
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
): Promise<Row> {
  const base = { variant: variant.name, id: question.id, kind: question.kind };
  try {
    const answer = await ask(
      store,
      variant.model,
      variant.mode,
      question.question,
      question.history,
    );
    const { expected } = question;
    const right = answer.citations.filter(
      (c) =>
        c.sourceId === expected?.source && expected.pages.includes(c.page ?? 0),
    );
    const places = answer.citations.map((c) =>
      locate(c.text, c.page ?? 0, pages[c.sourceId] ?? []),
    );
    const nextRight = answer.citations.some(
      (c, i) =>
        places[i]!.spillsOver &&
        c.sourceId === expected?.source &&
        expected.pages.includes((c.page ?? 0) + 1),
    );
    return {
      ...base,
      // Richtig: Mindestens ein Zitat trifft die erwartete Seite, oder themenfremd wird als solches erkannt.
      ok: expected ? answer.found && right.length > 0 : !answer.found,
      okWithNext: expected
        ? answer.found && (right.length > 0 || nextRight)
        : !answer.found,
      answerOk: expected
        ? new RegExp(expected.answer, "is").test(answer.text)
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
  const queue = [...questions];
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift())
      rows.push(await evaluate(store, variant, next));
  };
  await Promise.all(Array.from({ length: Number(args.concurrency) }, worker));
  return questions.map((question) =>
    rows.find((row) => row.id === question.id)!,
  );
}

const share = (hit: number, all: number) => (all ? `${hit}/${all}` : "–");
const median = (list: number[]) =>
  list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;

function summarize(name: string, all: Row[]) {
  const rows = all.filter((row) => !row.error);
  const inScope = rows.filter((row) => row.kind !== "themenfremd");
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
    )}\n\n${markdown(variants.map((variant, i) => summarize(variant.name, results[i]!)))}\n`,
  );
  for (const limit of limits) console.log(`Limit erreicht: ${limit}`);
  if (args.out)
    await writeFile(
      args.out,
      `${JSON.stringify({ date: new Date().toISOString(), imports: imports.map(({ id, ms }) => ({ id, ms })), rows }, null, 2)}\n`,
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
