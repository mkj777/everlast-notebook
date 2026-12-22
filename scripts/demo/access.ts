import { fstatSync, readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";

/** Wo die App läuft und wer sich anmeldet. Nichts davon darf in einer Ausgabe landen. */
export type Access = { origin: string; email: string; password: string };

/** Ein Fehler, dessen Text schon sagt, was los ist. */
export class Problem extends Error {}

/** Adresse, E-Mail und Passwort: versteckt eingetippt oder als drei Zeilen aus einer Datei (`< datei`). */
export async function readAccess(): Promise<Access> {
  // Damit schreibt Playwright jede Eingabe mit, auch das Passwort.
  if (process.env.DEBUG || process.env.PWDEBUG)
    throw new Problem(
      "DEBUG oder PWDEBUG ist gesetzt. Damit stünde das Passwort in der Ausgabe.",
    );
  if (process.stdin.isTTY) {
    console.log("Die Eingaben bleiben unsichtbar. Einfügen geht.");
    const origin = parseAddress(await askHidden("Adresse der App: "));
    const email = await askHidden("E-Mail: ");
    return checked({ origin, email, password: await askHidden("Passwort: ") });
  }
  // Das Fenster von Git Bash gibt sich als Pipe aus. Dort wäre das Passwort beim Tippen zu sehen.
  if (!fstatSync(0).isFile())
    throw new Problem(
      "Hier ließe sich das Passwort nicht verstecken. Starte den Befehl in PowerShell oder im Windows Terminal.",
    );
  const [address = "", email = "", password = ""] = readFileSync(0, "utf8")
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/);
  return checked({ origin: parseAddress(address), email, password });
}

function checked(access: Access): Access {
  if (!access.email.trim() || !access.password)
    throw new Problem("E-Mail oder Passwort fehlt.");
  return { ...access, email: access.email.trim() };
}

/** Nur Schema und Host. Ohne https ginge das Passwort lesbar durchs Netz. */
export function parseAddress(text: string): string {
  const input = text.trim();
  const url = URL.parse(
    /^https?:\/\//.test(input) ? input : `https://${input}`,
  );
  if (!input || !url) throw new Problem("Das ist keine gültige Adresse.");
  const local = ["localhost", "127.0.0.1"].includes(url.hostname);
  if (url.protocol !== "https:" && !local)
    throw new Problem("Die Adresse muss mit https:// beginnen.");
  return url.origin;
}

function askHidden(prompt: string): Promise<string> {
  process.stdout.write(prompt);
  const silent = new Writable({ write: (_chunk, _encoding, done) => done() });
  const lines = createInterface({
    input: process.stdin,
    output: silent,
    terminal: true,
    historySize: 0,
  });
  return new Promise((resolve) => {
    lines.once("SIGINT", () => {
      process.stdout.write("\n");
      process.exit(130);
    });
    lines.question("", (answer) => {
      lines.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

/** Die erste Zeile eines Fehlers ohne Zugangsdaten. Dahinter steht bei Playwright, was eingegeben wurde. */
export function describeError(error: unknown, access?: Access): string {
  const message = error instanceof Error ? error.message : String(error);
  let text = message.split("\n")[0]!;
  if (!access) return text;
  const { origin, email, password } = access;
  const secrets = [origin, new URL(origin).host, email, password]
    .flatMap((value) => [
      value,
      encodeURIComponent(value),
      JSON.stringify(value).slice(1, -1),
    ])
    // Das Längste zuerst, sonst bliebe vom Rest etwas stehen.
    .sort((a, b) => b.length - a.length);
  for (const secret of secrets) text = text.replaceAll(secret, "***");
  return text;
}
