import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { openFindings, readCosts } from "../../scripts/stats/github";
import { byModel, insert, modelName } from "../../scripts/stats/report";
import {
  dollars,
  folderName,
  overlap,
  PAUSE_MS,
  readUsage,
  Usage,
  withoutPauses,
  type Entry,
} from "../../scripts/stats/transcripts";

const answer = (
  uuid: string,
  id: string,
  session: string,
  minute: number,
  output = 10,
): Entry => ({
  type: "assistant",
  uuid,
  sessionId: session,
  timestamp: new Date(minute * 60_000).toISOString(),
  message: {
    id,
    model: "claude-opus-5-6",
    usage: {
      input_tokens: 1,
      output_tokens: output,
      cache_read_input_tokens: 100,
      cache_creation_input_tokens: 30,
      cache_creation: { ephemeral_1h_input_tokens: 20 },
    },
  },
});

describe("Transkripte", () => {
  it("eine Antwort in mehreren Zeilen zählt als eine Anfrage", () => {
    const usage = new Usage();
    usage.add(answer("a", "msg_1", "s1", 0));
    usage.add(answer("b", "msg_1", "s1", 0));
    expect([...usage.requests.values()]).toEqual([
      {
        model: "claude-opus-5-6",
        session: "s1",
        subagent: false,
        input: 1,
        output: 10,
        cacheWrite5m: 10,
        cacheWrite1h: 20,
        cacheRead: 100,
      },
    ]);
  });

  it("was eine fortgesetzte Session kopiert, zählt nur einmal", () => {
    const usage = new Usage();
    usage.add(answer("a", "msg_1", "s1", 0));
    usage.add(answer("b", "msg_2", "s1", 5));
    usage.add(answer("a", "msg_1", "s2", 0));
    usage.add(answer("b", "msg_2", "s2", 5));
    expect(usage.sessions).toEqual(new Set(["s1"]));
    usage.add(answer("c", "msg_3", "s2", 8));
    expect(usage.requests.size).toBe(3);
    expect(usage.sessions.size).toBe(2);
    expect(overlap(usage.busy)).toMatchObject({ total: 5 * 60_000, peak: 1 });
  });

  it.each([
    ["a", "b"],
    ["b", "a"],
  ])(
    "das Original bleibt eine Session, in Datei %s neben der Fortsetzung in %s",
    async (original, continuation) => {
      const home = mkdtempSync(join(tmpdir(), "stats-"));
      const folder = join(home, ".claude", "projects", folderName("/repo"));
      mkdirSync(folder, { recursive: true });
      const write = (name: string, entries: Entry[]) =>
        writeFileSync(
          join(folder, `${name}.jsonl`),
          entries.map((entry) => JSON.stringify(entry)).join("\n"),
        );
      write(original, [answer("a", "msg_1", "s1", 0)]);
      write(continuation, [
        answer("a", "msg_1", "s2", 0),
        answer("b", "msg_2", "s2", 5),
      ]);
      // `homedir` liest je nach System das eine oder das andere.
      vi.stubEnv("HOME", home);
      vi.stubEnv("USERPROFILE", home);
      try {
        const usage = await readUsage("/repo");
        expect(usage.sessions).toEqual(new Set(["s1", "s2"]));
      } finally {
        vi.unstubAllEnvs();
        rmSync(home, { recursive: true, force: true });
      }
    },
  );

  it("Meldungen von Claude Code selbst sind keine Anfrage", () => {
    const usage = new Usage();
    const entry = answer("a", "msg_1", "s1", 0);
    entry.message!.model = "<synthetic>";
    usage.add(entry);
    expect(usage.requests.size).toBe(0);
    expect(usage.busy).toEqual([]);
  });

  it("Subagenten zählen für sich, ihre Tokens zum Modell", () => {
    const usage = new Usage();
    usage.add(answer("a", "msg_1", "s1", 0));
    usage.add(answer("b", "msg_2", "s1", 1), "agent-1.jsonl");
    const [row] = byModel(
      usage.requests.values(),
      new Map([["claude-opus-5-6", usage.subagents.size]]),
    );
    expect(row).toMatchObject({ sessions: 1, subagents: 1 });
    expect(row!.tokens.output).toBe(20);
  });

  it("lange Pausen sind keine Arbeitszeit", () => {
    expect(withoutPauses([PAUSE_MS * 3, 0, PAUSE_MS])).toEqual([
      [0, PAUSE_MS],
      [PAUSE_MS * 3, PAUSE_MS * 3],
    ]);
  });

  it("wer gleichzeitig arbeitet, zählt einmal für die Zeit und zweimal für die Summe", () => {
    expect(
      overlap([
        [0, 10],
        [5, 15],
        [20, 25],
      ]),
    ).toEqual({ any: 20, total: 25, peak: 2 });
  });

  it("Claude Code ersetzt im Ordnernamen alles außer Buchstaben und Ziffern", () => {
    expect(folderName("C:/code/mein_repo.worktrees/")).toBe(
      "C--code-mein-repo-worktrees-",
    );
  });
});

describe("Kosten", () => {
  const none = {
    input: 0,
    output: 0,
    cacheWrite5m: 0,
    cacheWrite1h: 0,
    cacheRead: 0,
  };

  it("jede Art von Token hat ihren Preis", () => {
    const million = 1_000_000;
    const cost = (tokens: Partial<typeof none>) =>
      dollars("claude-opus-5-6", { ...none, ...tokens });
    expect(cost({ input: million })).toBe(4);
    expect(cost({ output: million })).toBe(20);
    expect(cost({ cacheWrite5m: million })).toBe(5);
    expect(cost({ cacheWrite1h: million })).toBe(8);
    expect(cost({ cacheRead: million })).toBeCloseTo(0.2);
  });

  it("Haiku kostet mit langem Prompt das Fünffache", () => {
    const cost = (input: number) =>
      dollars("claude-haiku-5-5", { ...none, input });
    expect(cost(100_000)).toBeCloseTo(0.01);
    expect(cost(200_000)).toBeCloseTo(0.1);
  });

  it("ein unbekanntes Modell ist ein Fehler, nicht kostenlos", () => {
    expect(() => dollars("claude-neu-9-9", none)).toThrow("claude-neu-9-9");
  });

  it("liest die Summen von Review und Fixer aus dem Log", () => {
    const line = (job: string, cost: string) =>
      `${job}\tRun action\t2026-12-22T17:10:25Z   "total_cost_usd": ${cost},`;
    const log = [
      line("review", "0.5"),
      "review\tRun action\tetwas anderes",
      line("fix", "0.25"),
      line("repair / fix", "0.25"),
    ].join("\n");
    expect(readCosts(log)).toEqual({ review: 0.5, fixer: 0.5, calls: 3 });
  });
});

describe("Funde", () => {
  const findings = [
    { path: "src/app/page.tsx", line: 3 },
    { path: "src/app/page.tsx", line: 30 },
  ];

  it("nennt der Fixer nichts mehr, sind alle behoben", () => {
    const fixer = "The fixer pushed abc.\n\nStill open:\n- nothing";
    expect(openFindings({ findings, fixer })).toEqual([]);
  });

  it("offen ist, was er mit Datei und Zeile oder mit Nummer nennt", () => {
    const pushed = "The fixer pushed abc.\n\nStill open:\n";
    expect(
      openFindings({ findings, fixer: `${pushed}- page.tsx:30, zu groß` }),
    ).toEqual([findings[1]]);
    expect(
      openFindings({ findings, fixer: `${pushed}- Fund 1 nur zum Teil` }),
    ).toEqual([findings[0]]);
  });

  it("wurde nur ein Teil nicht gepusht, ist kein Fund sicher behoben", () => {
    const fixer = [
      "The fixer pushed abc.",
      "",
      "Changed:",
      "- etwas anderes",
      "",
      "Not pushed or only in part, the findings are open:",
      "- Seite und Workflow (not pushed: .github/workflows/ci.yml, protected path)",
      "",
      "Left out, as the fixer may not change these paths:",
      "- .github/workflows/ci.yml",
      "",
      "Still open:",
      "- the findings behind every change that was not pushed",
    ].join("\n");
    expect(openFindings({ findings, fixer })).toEqual(findings);
  });

  it("ohne Push oder ohne Meldung ist nichts behoben", () => {
    const fixer = "The fixer changed nothing.\n\nStill open:\n- page.tsx:3";
    expect(openFindings({ findings, fixer })).toEqual(findings);
    expect(openFindings({ findings, fixer: undefined })).toEqual(findings);
  });
});

describe("README", () => {
  it("ersetzt nur, was zwischen den Marken steht", () => {
    const readme = "a\n<!-- stats:start -->\nalt\n<!-- stats:end -->\nb";
    const text = insert(readme, "neu");
    expect(text).toBe("a\n<!-- stats:start -->\nneu\n<!-- stats:end -->\nb");
    expect(insert(text, "neu")).toBe(text);
    expect(() => insert("ohne Marken", "neu")).toThrow("stats:start");
  });

  it("schreibt Modelle so, wie sie heißen", () => {
    expect(modelName("claude-opus-5-6")).toBe("Opus 5.6");
  });
});
