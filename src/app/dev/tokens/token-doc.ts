/** Liest docs/design-tokens.md. Musterseite und Abgleich-Test nutzen dieselben Daten. */

export interface Token {
  /** Überschrift, unter der das Token steht, zum Beispiel „Farben“. */
  group: string;
  name: string;
  value: string;
  utility: string;
  usage: string;
}

export interface ContrastPair {
  foreground: string;
  background: string;
  ratio: number;
  minimum: number;
}

export function parseTokenDoc(markdown: string): {
  tokens: Token[];
  contrasts: ContrastPair[];
} {
  const tokens: Token[] = [];
  const contrasts: ContrastPair[] = [];
  let group = "";

  for (const line of markdown.split(/\r?\n/)) {
    if (line.startsWith("## ")) group = line.slice(3).trim();
    if (!line.startsWith("| `")) continue;

    const [first = "", second = "", third = "", fourth = ""] = line
      .split("|")
      .slice(1, -1)
      .map((cell) => cell.trim());

    if (first.startsWith("`--")) {
      tokens.push({
        group,
        name: unquote(first),
        value: unquote(second),
        utility: unquote(third),
        usage: fourth,
      });
    } else {
      contrasts.push({
        foreground: unquote(first),
        background: unquote(second),
        ratio: Number(third),
        minimum: Number(fourth),
      });
    }
  }

  return { tokens, contrasts };
}

function unquote(cell: string): string {
  return cell.replace(/^`|`$/g, "");
}
