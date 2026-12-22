import {
  createReadStream,
  existsSync,
  readdirSync,
  realpathSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";

// Zählt die Transkripte von Claude Code aus. Gelesen werden nur Zeitpunkte, Modelle und Token-Zahlen,
// nie der Inhalt einer Nachricht.

/** Zehn Minuten, so lange darf in Claude Code ein einzelner Befehl laufen. Was länger still ist, wartet. */
export const PAUSE_MS = 10 * 60_000;

export type Tokens = {
  input: number;
  output: number;
  cacheWrite5m: number;
  cacheWrite1h: number;
  cacheRead: number;
};

/** Eine Anfrage an ein Modell. */
type Request = Tokens & { model: string; session: string; subagent: boolean };

export type Entry = {
  type?: string;
  uuid?: string;
  sessionId?: string;
  timestamp?: string;
  isSidechain?: boolean;
  message?: {
    id?: string;
    model?: string;
    usage?: {
      input_tokens?: number;
      output_tokens?: number;
      cache_read_input_tokens?: number;
      cache_creation_input_tokens?: number;
      cache_creation?: {
        ephemeral_5m_input_tokens?: number;
        ephemeral_1h_input_tokens?: number;
      } | null;
    };
  };
};

export class Usage {
  readonly requests = new Map<string, Request>();
  /** Datei des Subagenten und sein Modell. */
  readonly subagents = new Map<string, string>();
  private readonly entries = new Set<string>();
  private readonly times = new Map<string, number[]>();

  /**
   * Eine fortgesetzte Session kann den alten Verlauf in ihre neue Datei kopieren. Jeder Eintrag zählt deshalb
   * nur einmal. Eine Antwort steht zudem in mehreren Zeilen, jede mit den Tokens der ganzen Anfrage.
   */
  add(entry: Entry, subagent?: string) {
    const { type, uuid, sessionId, timestamp, message } = entry;
    if (!uuid || !sessionId || !timestamp || this.entries.has(uuid)) return;
    this.entries.add(uuid);
    if (type !== "user" && type !== "assistant" && type !== "system") return;
    if (!this.times.has(sessionId)) this.times.set(sessionId, []);
    this.times.get(sessionId)!.push(Date.parse(timestamp));

    const { id, model, usage } = message ?? {};
    // „<synthetic>“ sind Meldungen von Claude Code selbst, dahinter steht keine Anfrage.
    if (type !== "assistant" || !id || !model?.startsWith("claude-") || !usage)
      return;
    if (subagent) this.subagents.set(subagent, model);
    const written = usage.cache_creation_input_tokens ?? 0;
    const hour = usage.cache_creation?.ephemeral_1h_input_tokens ?? 0;
    const seen = this.requests.get(id);
    this.requests.set(id, {
      model,
      session: seen?.session ?? sessionId,
      subagent: Boolean(subagent),
      input: usage.input_tokens ?? 0,
      output: Math.max(seen?.output ?? 0, usage.output_tokens ?? 0),
      cacheWrite5m: written - hour,
      cacheWrite1h: hour,
      cacheRead: usage.cache_read_input_tokens ?? 0,
    });
  }

  /** Sessions mit mindestens einer Anfrage. Subagenten gehören zu ihrer Session. */
  get sessions() {
    return new Set([...this.requests.values()].map(({ session }) => session));
  }

  /** Von wann bis wann jede Session gearbeitet hat, ohne Pausen. */
  get busy(): Interval[] {
    return [...this.times]
      .filter(([session]) => this.sessions.has(session))
      .flatMap(([, times]) => withoutPauses(times));
  }
}

export type Interval = [start: number, end: number];

export function withoutPauses(times: number[], pause = PAUSE_MS): Interval[] {
  const intervals: Interval[] = [];
  for (const time of times.toSorted((a, b) => a - b)) {
    const last = intervals.at(-1);
    if (last && time - last[1] <= pause) last[1] = time;
    else intervals.push([time, time]);
  }
  return intervals;
}

/** Wie lange mindestens einer gearbeitet hat, wie lange alle zusammen und wie viele höchstens zugleich. */
export function overlap(intervals: Interval[]) {
  const edges = intervals
    .filter(([start, end]) => end > start)
    .flatMap(([start, end]) => [
      { time: start, step: 1 },
      { time: end, step: -1 },
    ])
    .sort((a, b) => a.time - b.time || a.step - b.step);
  let [active, peak, any, total] = [0, 0, 0, 0];
  edges.forEach(({ time, step }, index) => {
    const span = time - (edges[index - 1]?.time ?? time);
    if (active > 0) any += span;
    total += active * span;
    active += step;
    peak = Math.max(peak, active);
  });
  return { any, total, peak };
}

/**
 * Dollar je Million Tokens laut https://platform.claude.com/docs/en/about-claude/pricing (22.12.2026).
 * Fehlt ein Modell, bricht das Skript ab, statt es umsonst zu rechnen.
 */
const PRICES: Record<string, { input: number; output: number; read: number }> =
  {
    "claude-fable-5-2": { input: 8, output: 40, read: 0.2 },
    "claude-opus-5-6": { input: 4, output: 20, read: 0.2 },
    "claude-opus-5-5": { input: 4, output: 20, read: 0.2 },
    "claude-sonnet-5-6": { input: 2, output: 10, read: 0.1 },
    "claude-haiku-5-5": { input: 0.1, output: 0.5, read: 0.01 },
  };

export function dollars(model: string, tokens: Tokens): number {
  const price = PRICES[model];
  if (!price) throw new Error(`Für ${model} fehlt der Preis in PRICES.`);
  const write5m = tokens.cacheWrite5m * price.input * 1.25;
  const write1h = tokens.cacheWrite1h * price.input * 2;
  const sum =
    tokens.input * price.input +
    tokens.output * price.output +
    tokens.cacheRead * price.read +
    write5m +
    write1h;
  // Haiku 5.5 kostet ab 100.000 Tokens Eingabe das Fünffache.
  const prompt =
    tokens.input + tokens.cacheRead + tokens.cacheWrite5m + tokens.cacheWrite1h;
  const long = model === "claude-haiku-5-5" && prompt > 100_000;
  return ((long ? 5 : 1) * sum) / 1e6;
}

/** So heißt der Ordner, in dem Claude Code die Transkripte eines Projekts ablegt. */
export const folderName = (path: string) => path.replace(/[^a-zA-Z0-9]/g, "-");

/**
 * Liest alle Transkripte dieses Repos und seiner Worktrees. Mehrere Konfigurationsordner können auf dieselben
 * Dateien zeigen, jede wird nur einmal gelesen.
 */
export async function readUsage(repo: string): Promise<Usage> {
  const home = homedir();
  const roots = readdirSync(home)
    .filter((name) => /^\.claude\d*$/.test(name))
    .map((name) => join(home, name, "projects"))
    .filter((path) => existsSync(path))
    .map((path) => realpathSync(path));
  const main = folderName(repo);
  const worktrees = folderName(`${repo}.worktrees/`);
  const files = new Set(
    [...new Set(roots)].flatMap((root) =>
      readdirSync(root)
        .filter((name) => name === main || name.startsWith(worktrees))
        .flatMap((name) =>
          readdirSync(join(root, name), { recursive: true, encoding: "utf8" })
            .filter((file) => file.endsWith(".jsonl"))
            .map((file) => realpathSync(join(root, name, file))),
        ),
    ),
  );
  // Ein kopierter Eintrag zählt für die Datei, die zuerst gelesen wird. Die Namen sind zufällig. Deshalb kommt
  // zuerst, was früher endet: Das Original endet vor der Fortsetzung, die es kopiert hat. Subagenten folgen
  // nach allen Sessions.
  const order = [];
  for (const file of [...files].sort()) {
    const subagent = /[\\/]subagents[\\/]/.test(file) ? file : undefined;
    let end = 0;
    for await (const { timestamp } of entries(file))
      if (timestamp) end = Math.max(end, Date.parse(timestamp));
    order.push({ file, subagent, end });
  }
  order.sort(
    (a, b) => Number(!!a.subagent) - Number(!!b.subagent) || a.end - b.end,
  );
  const usage = new Usage();
  for (const { file, subagent } of order)
    for await (const entry of entries(file)) usage.add(entry, subagent);
  return usage;
}

async function* entries(file: string) {
  for await (const line of createInterface({
    input: createReadStream(file),
  })) {
    const entry = parse(line);
    if (entry) yield entry;
  }
}

/** Die letzte Zeile kann halb geschrieben sein, solange eine Session läuft. */
function parse(line: string): Entry | undefined {
  try {
    return JSON.parse(line) as Entry;
  } catch {
    return undefined;
  }
}
