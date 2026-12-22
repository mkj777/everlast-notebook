import { execFile } from "node:child_process";
import { promisify } from "node:util";

// Zählt Issues, Pull Requests, Reviews und Läufe in GitHub Actions. Braucht ein angemeldetes `gh`.

const run = promisify(execFile);

export async function command(program: string, args: string[]) {
  const { stdout } = await run(program, args, { maxBuffer: 256 * 1024 * 1024 });
  return stdout;
}

const gh = (...args: string[]) => command("gh", args);

export type Finding = { path: string; line: number | null };

/** Ein Review aus der CI mit dem, was der Fixer danach gemeldet hat. */
export type Review = { findings: Finding[]; fixer: string | undefined };

/**
 * Welche Funde nach dem Fixer offen sind. Seine Meldung nennt sie unter „Still open“ mit Datei und Zeile oder
 * als „Fund 1“. Hat er nichts gepusht, sind alle offen. Ebenso, wenn er nur einen Teil nicht pushen konnte:
 * Dann nennt die Meldung nur die betroffenen Dateien, und welche Funde dahinterstehen, lässt sich nicht sagen.
 */
export function openFindings({ findings, fixer }: Review): Finding[] {
  if (!fixer?.startsWith("The fixer pushed")) return findings;
  const open = fixer.split("Still open:")[1] ?? "";
  // Diese Zeile schreibt `fixer-report.sh`, sobald eine Änderung oder ein Pfad nicht gepusht wurde.
  if (open.includes("the findings behind every change that was not pushed"))
    return findings;
  return findings.filter(({ path, line }, index) => {
    const place = `${path.split("/").at(-1)}:${line}`;
    // Nach der Zahl darf keine Ziffer folgen: Zeile 3 ist nicht Zeile 30.
    return [place, `Fund ${index + 1}`].some((name) =>
      new RegExp(`${RegExp.escape(name)}(?!\\d)`).test(open),
    );
  });
}

type PullRequest = {
  merged: boolean;
  state: string;
  reviews: Review[];
};

const QUERY = `query($owner: String!, $repo: String!, $endCursor: String) {
  repository(owner: $owner, name: $repo) {
    closed: issues(states: CLOSED) { totalCount }
    open: issues(states: OPEN) { totalCount }
    pullRequests(first: 40, after: $endCursor) {
      pageInfo { hasNextPage endCursor }
      nodes {
        state
        merged
        comments(first: 60) { nodes { author { login } createdAt body } }
        reviews(first: 20) { nodes {
          body createdAt
          comments(first: 30) { nodes { path line originalLine } }
        } }
      }
    }
  }
}`;

type Page = {
  data: {
    repository: {
      closed: { totalCount: number };
      open: { totalCount: number };
      pullRequests: {
        nodes: {
          state: string;
          merged: boolean;
          comments: {
            nodes: {
              author: { login: string } | null;
              createdAt: string;
              body: string;
            }[];
          };
          reviews: {
            nodes: {
              body: string;
              createdAt: string;
              comments: {
                nodes: {
                  path: string;
                  line: number | null;
                  originalLine: number | null;
                }[];
              };
            }[];
          };
        }[];
      };
    };
  };
};

export async function readIssuesAndPulls() {
  const pages = JSON.parse(
    await gh(
      ...["api", "graphql", "--paginate", "--slurp", "-f", `query=${QUERY}`],
      ...["-F", "owner={owner}", "-F", "repo={repo}"],
    ),
  ) as Page[];
  const { closed, open } = pages[0]!.data.repository;
  const pulls = pages
    .flatMap((page) => page.data.repository.pullRequests.nodes)
    .map(({ state, merged, comments, reviews }): PullRequest => {
      const reports = comments.nodes.filter(
        ({ author, body }) =>
          author?.login === "github-actions" && body.startsWith("The fixer "),
      );
      const own = reviews.nodes.filter(({ body }) =>
        body.includes("<!-- claude-review -->"),
      );
      return {
        state,
        merged,
        reviews: own.map(({ createdAt, comments: found }, index) => ({
          findings: found.nodes.map(({ path, line, originalLine }) => ({
            path,
            // `line` ist leer, sobald sich die Stelle geändert hat.
            line: originalLine ?? line,
          })),
          fixer: reports.find(
            (report) =>
              report.createdAt > createdAt &&
              report.createdAt < (own[index + 1]?.createdAt ?? "9999"),
          )?.body,
        })),
      };
    });
  return {
    issues: { closed: closed.totalCount, open: open.totalCount },
    pulls,
  };
}

type Run = {
  id: number;
  name: string;
  conclusion: string | null;
  run_started_at: string;
  updated_at: string;
};

export async function readRuns() {
  const pages = JSON.parse(
    await gh(
      ...["api", "--paginate", "--slurp"],
      "repos/{owner}/{repo}/actions/runs?per_page=100&status=completed",
    ),
  ) as { workflow_runs: Run[] }[];
  const runs = pages
    .flatMap((page) => page.workflow_runs)
    .filter(({ conclusion }) => conclusion !== "skipped");
  const reviews = runs.filter(({ name }) => name === "Claude Review");
  return {
    total: runs.length,
    minutes:
      runs.reduce(
        (sum, { run_started_at, updated_at }) =>
          sum + Date.parse(updated_at) - Date.parse(run_started_at),
        0,
      ) / 60_000,
    review: await readReviewCosts(reviews),
  };
}

/** Die Action schreibt nach jedem Aufruf ins Log, was er zum Listenpreis gekostet hätte. */
export function readCosts(log: string) {
  const costs = { review: 0, fixer: 0, calls: 0 };
  for (const [, job, value] of log.matchAll(
    /^([^\t\n]*)\t.*"total_cost_usd": ([\d.]+)/gm,
  )) {
    costs[/fix|repair/.test(job!) ? "fixer" : "review"] += Number(value);
    costs.calls++;
  }
  return costs;
}

async function readReviewCosts(runs: Run[]) {
  const sum = { review: 0, fixer: 0, calls: 0, withoutLog: 0 };
  const queue = [...runs];
  // GitHub löscht Logs nach 90 Tagen. Acht Downloads zugleich, sonst dauert es über eine Minute.
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      for (let next = queue.pop(); next; next = queue.pop()) {
        const log = await gh("run", "view", String(next.id), "--log").catch(
          () => "",
        );
        const costs = readCosts(log);
        // War das Review schon da, startet der Lauf kein Modell. Dann fehlt auch nichts.
        const started = log.includes("Run anthropics/claude-code-action@");
        if (!log || (started && costs.calls === 0)) sum.withoutLog++;
        sum.review += costs.review;
        sum.fixer += costs.fixer;
        sum.calls += costs.calls;
      }
    }),
  );
  return sum;
}
