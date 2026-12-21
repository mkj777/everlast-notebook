import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";

/**
 * Liest GEMINI_API_KEY aus der Umgebung, sonst aus der .env.local im Haupt-Checkout.
 * `--git-common-dir` zeigt auch aus einem Worktree dorthin, der Schlüssel muss also nie kopiert werden.
 */
export function loadApiKey(): string {
  if (!process.env.GEMINI_API_KEY) {
    const gitDir = execFileSync(
      "git",
      ["rev-parse", "--path-format=absolute", "--git-common-dir"],
      {
        encoding: "utf8",
        cwd: import.meta.dirname,
      },
    ).trim();
    const envFile = resolve(dirname(gitDir), ".env.local");
    if (existsSync(envFile)) process.loadEnvFile(envFile);
  }
  const key = process.env.GEMINI_API_KEY;
  if (!key)
    throw new Error(
      "GEMINI_API_KEY fehlt (Umgebung oder .env.local im Haupt-Checkout).",
    );
  return key;
}
