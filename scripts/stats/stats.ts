import { readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import {
  command,
  openFindings,
  readIssuesAndPulls,
  readRuns,
} from "./github.ts";
import { byModel, insert, report } from "./report.ts";
import { readUsage } from "./transcripts.ts";

// Misst, wie dieses Projekt entstanden ist: pnpm stats zeigt die Zahlen, pnpm stats --write schreibt sie ins
// README. Läuft nur auf dem Rechner, auf dem die Transkripte liegen, und braucht `gh` und ein geholtes `main`.

const git = async (...args: string[]) =>
  (await command("git", args)).trim().replaceAll("\\", "/");

/** Der Haupt-Checkout, auch wenn das Skript in einem Worktree läuft. */
const repo = async () =>
  dirname(await git("rev-parse", "--path-format=absolute", "--git-common-dir"));

/** Die Tests werden nur aufgelistet. Dafür brauchen sie Werte, aber keine Datenbank. */
async function countTests() {
  const env = {
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:1",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "nur-zum-auflisten",
    SUPABASE_SECRET_KEY: "nur-zum-auflisten",
  };
  Object.assign(process.env, env);
  const [unit, browser] = await Promise.all([
    command(process.execPath, [
      "node_modules/vitest/vitest.mjs",
      "list",
      "--json",
      // Sonst fehlen Tests, die in einer Schleife oder mit `it.each` entstehen.
      "--no-static-parse",
    ]),
    command(process.execPath, [
      "node_modules/@playwright/test/cli.js",
      "test",
      "--list",
    ]),
  ]);
  const total = /Total: (\d+) tests?/.exec(browser)?.[1];
  if (!total) throw new Error("Playwright hat keine Tests aufgelistet.");
  return {
    unit: (JSON.parse(unit) as unknown[]).length,
    browser: Number(total),
  };
}

const measuredAt = new Date();
const [usage, { issues, pulls }, runs, tests, commits, firstCommit] =
  await Promise.all([
    repo().then(readUsage),
    readIssuesAndPulls(),
    readRuns(),
    countTests(),
    git("rev-list", "--count", "--no-merges", "origin/main"),
    git("log", "--max-parents=0", "--format=%aI", "origin/main"),
  ]);

// Zwei PRs sollten nur den Review-Workflow testen, einer mit eingebautem Fehler. Sie sind ohne Merge geschlossen.
const reviewed = pulls.filter(
  ({ state, reviews }) => state !== "CLOSED" && reviews.length > 0,
);
const reviews = reviewed.flatMap((pull) => pull.reviews);
const findings = reviews.flatMap((review) => review.findings);
const open = reviews.flatMap(openFindings);
const subagents = new Map<string, number>();
for (const model of usage.subagents.values())
  subagents.set(model, (subagents.get(model) ?? 0) + 1);

const text = report({
  measuredAt,
  firstCommit: new Date(firstCommit),
  commits: Number(commits),
  issues,
  pulls: {
    merged: pulls.filter(({ merged }) => merged).length,
    open: pulls.filter(({ state }) => state === "OPEN").length,
  },
  reviews: {
    pulls: reviewed.length,
    clean: reviewed.filter((pull) =>
      pull.reviews.every((review) => review.findings.length === 0),
    ).length,
    findings: findings.length,
    fixed: findings.length - open.length,
    protectedPath: open.filter(({ path }) => path.startsWith(".github/"))
      .length,
  },
  runs,
  reviewCosts: runs.review,
  tests,
  sessions: usage.sessions.size,
  subagents: usage.subagents.size,
  busy: usage.busy,
  models: byModel(usage.requests.values(), subagents),
});

console.log(text);
if (process.argv.includes("--write")) {
  writeFileSync("README.md", insert(readFileSync("README.md", "utf8"), text));
  console.log("\nSteht jetzt im README.");
}
