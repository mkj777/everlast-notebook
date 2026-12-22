import { dollars, overlap, type Interval, type Tokens } from "./transcripts.ts";

// Baut aus den Zahlen den Abschnitt für das README. Hinein kommen nur Summen.

export type Numbers = {
  measuredAt: Date;
  firstCommit: Date;
  commits: number;
  issues: { closed: number; open: number };
  pulls: { merged: number; open: number };
  reviews: {
    pulls: number;
    clean: number;
    findings: number;
    fixed: number;
    protectedPath: number;
  };
  runs: { total: number; minutes: number };
  reviewCosts: {
    review: number;
    fixer: number;
    calls: number;
    withoutLog: number;
  };
  tests: { unit: number; browser: number };
  sessions: number;
  subagents: number;
  busy: Interval[];
  models: {
    model: string;
    sessions: number;
    subagents: number;
    tokens: Tokens;
    dollars: number;
  }[];
};

const START = "<!-- stats:start -->";
const END = "<!-- stats:end -->";

const number = (value: number, digits = 0) =>
  value.toLocaleString("de-DE", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

const day = (date: Date) =>
  date.toLocaleString("de-DE", {
    timeZone: "Europe/Berlin",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const hours = (ms: number) => `${number(ms / 3_600_000, 1)} h`;

const money = (value: number) => `${number(value, value < 1 ? 2 : 0)} $`;

/** Große Zahlen in Millionen. Kleine bleiben ausgeschrieben, sonst stünde dort 0. */
const tokens = (value: number) =>
  value >= 100_000 ? `${number(value / 1e6, 1)} Mio.` : number(value);

const agents = ({ sessions, subagents }: Numbers["models"][number]) =>
  [
    sessions > 0 && `${number(sessions)} Sessions`,
    subagents > 0 && `${number(subagents)} Subagenten`,
  ]
    .filter(Boolean)
    .join(", ");

/** „claude-opus-5-6“ wird zu „Opus 5.6“. */
export const modelName = (id: string) =>
  id.replace(
    /^claude-([a-z]+)-(\d+)-(\d+).*$/,
    (_all, name: string, major, minor) =>
      `${name[0]!.toUpperCase()}${name.slice(1)} ${major}.${minor}`,
  );

export function report(numbers: Numbers): string {
  const { issues, pulls, reviews, runs, reviewCosts, tests, models } = numbers;
  const time = overlap(numbers.busy);
  const local = models.reduce((sum, model) => sum + model.dollars, 0);
  const inActions = reviewCosts.review + reviewCosts.fixer;
  const open = reviews.findings - reviews.fixed;
  const rows = [
    [
      "Zeitraum",
      `${day(numbers.firstCommit)} bis ${day(numbers.measuredAt)}`,
      "Git, erster Commit bis zur Messung",
    ],
    [
      "Zeit, in der mindestens ein Agent gearbeitet hat",
      hours(time.any),
      "Transkripte",
    ],
    [
      "Arbeitszeit aller Agenten zusammen",
      `${hours(time.total)}, höchstens ${number(time.peak)} zugleich`,
      "Transkripte",
    ],
    [
      "Sessions",
      `${number(numbers.sessions)}, dazu ${number(numbers.subagents)} Subagenten`,
      "Transkripte",
    ],
    [
      "Issues",
      `${number(issues.closed + issues.open)}, davon ${number(issues.closed)} erledigt`,
      "GitHub",
    ],
    [
      "Pull Requests",
      `${number(pulls.merged)} gemergt, ${number(pulls.open)} offen`,
      "GitHub",
    ],
    ["Commits auf `main`", `${number(numbers.commits)} ohne Merges`, "Git"],
    [
      "Automatische Reviews",
      `${number(reviews.pulls)} PRs, davon ${number(reviews.clean)} ohne Fund`,
      "GitHub",
    ],
    [
      "Funde aus den Reviews",
      `${number(reviews.findings)}: ${number(reviews.fixed)} behob der Fixer, ${number(open)} nicht oder nur zum Teil, davon ${number(reviews.protectedPath)} in \`.github/\`, wo er nichts ändern darf`,
      "GitHub, Meldung des Fixers",
    ],
    [
      "Läufe in GitHub Actions",
      `${number(runs.total)} mit zusammen ${hours(runs.minutes * 60_000)}`,
      "GitHub",
    ],
    [
      "Tests",
      `${number(tests.unit)} Unit- und Integrationstests, ${number(tests.browser)} im Browser`,
      "Vitest, Playwright",
    ],
    [
      "Umgerechnete Kosten der Agenten",
      `${money(local + inActions)}: ${money(local)} lokal, ${money(reviewCosts.review)} Reviews, ${money(reviewCosts.fixer)} Fixer`,
      "Tokens mal Listenpreis, Logs der Reviews",
    ],
  ];
  return [
    `**Stand: ${day(numbers.measuredAt)} Uhr**, erzeugt mit \`pnpm stats --write\`.`,
    "",
    "| Was | Wert | Quelle |",
    "| --- | --- | --- |",
    ...rows.map((row) => `| ${row.join(" | ")} |`),
    "",
    "Tokens der lokalen Agenten nach Modell:",
    "",
    "| Modell | Läufe | Eingabe | Ausgabe | Cache geschrieben | Cache gelesen | Kosten |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...models.map(
      (row) =>
        `| ${[
          modelName(row.model),
          agents(row),
          tokens(row.tokens.input),
          tokens(row.tokens.output),
          tokens(row.tokens.cacheWrite5m + row.tokens.cacheWrite1h),
          tokens(row.tokens.cacheRead),
          money(row.dollars),
        ].join(" | ")} |`,
    ),
    ...(reviewCosts.withoutLog > 0
      ? [
          "",
          `Bei ${number(reviewCosts.withoutLog)} Läufen des Review-Workflows steht keine Summe im Log. Sie fehlen in den Kosten.`,
        ]
      : []),
  ].join("\n");
}

/** Ersetzt den Abschnitt zwischen den beiden Marken. */
export function insert(readme: string, text: string): string {
  const [before, rest] = readme.split(START);
  const after = rest?.split(END)[1];
  if (after === undefined)
    throw new Error(`Im README fehlen ${START} und ${END}.`);
  return `${before}${START}\n${text}\n${END}${after}`;
}

type Counted = Tokens & { model: string; session: string; subagent: boolean };

/** Summen je Modell, das teuerste zuerst. */
export function byModel(
  requests: Iterable<Counted>,
  subagents: Map<string, number>,
): Numbers["models"] {
  const models = new Map<
    string,
    { sessions: Set<string>; tokens: Tokens; dollars: number }
  >();
  for (const request of requests) {
    const { model, session, subagent } = request;
    if (!models.has(model))
      models.set(model, {
        sessions: new Set(),
        tokens: {
          input: 0,
          output: 0,
          cacheWrite5m: 0,
          cacheWrite1h: 0,
          cacheRead: 0,
        },
        dollars: 0,
      });
    const sum = models.get(model)!;
    if (!subagent) sum.sessions.add(session);
    for (const key of Object.keys(sum.tokens) as (keyof Tokens)[])
      sum.tokens[key] += request[key];
    sum.dollars += dollars(model, request);
  }
  return [...models]
    .map(([model, { sessions, tokens: sum, dollars: cost }]) => ({
      model,
      sessions: sessions.size,
      subagents: subagents.get(model) ?? 0,
      tokens: sum,
      dollars: cost,
    }))
    .sort((a, b) => b.dollars - a.dollars);
}
