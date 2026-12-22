import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { compile } from "tailwindcss";
import { describe, expect, it } from "vitest";
import { parseTokenDoc } from "@/app/dev/tokens/token-doc";

const css = readFileSync("src/app/globals.css", "utf8");
const { tokens, contrasts } = parseTokenDoc(
  readFileSync("docs/design-tokens.md", "utf8"),
);
const theme = parseTheme(css);

describe("docs/design-tokens.md und @theme", () => {
  it("nennen dieselben Tokens mit denselben Werten", () => {
    const documented = tokens.map(({ name, value }) => [name, value]);

    expect(theme.size).toBeGreaterThan(0);
    expect(new Set(tokens.map(({ name }) => name)).size).toBe(tokens.length);
    expect(Object.fromEntries(documented)).toEqual(Object.fromEntries(theme));
  });

  it("schalten die Vorgaben von Tailwind ab", async () => {
    const utilities = [
      "bg-red-500",
      "p-7",
      "shadow-md",
      "text-lg",
      "max-w-2xl",
    ];

    for (const utility of utilities) {
      expect(await buildUtility(utility), utility).toBe("");
    }
  });
});

describe("Utilities", () => {
  it.each(tokens)("$utility nutzt $name", async ({ name, value, utility }) => {
    const generated = await buildUtility(utility);

    expect(generated).toContain(expectedIn(name, value));
  });
});

describe("Kontraste", () => {
  it.each(contrasts)(
    "$foreground auf $background",
    ({ foreground, background, ratio, minimum }) => {
      const actual = contrast(color(foreground), color(background));

      expect(ratio).toBe(Math.floor(actual * 100) / 100);
      expect(actual).toBeGreaterThanOrEqual(minimum);
      expect([3, 4.5]).toContain(minimum);
    },
  );

  it("decken jede Farbe ab, die etwas bedeutet", () => {
    const checked = new Set(
      contrasts.flatMap((pair) => [pair.foreground, pair.background]),
    );
    const unchecked = [...theme.keys()]
      .filter((name) => name.startsWith("--color-"))
      .map((name) => name.replace("--color-", ""))
      .filter((name) => !checked.has(name));

    // Beide tragen keine Information, siehe docs/design-tokens.md.
    expect(unchecked.sort()).toEqual(["line", "overlay"]);
  });
});

/** Woran man in den erzeugten Regeln erkennt, dass sie das Token nutzen. */
function expectedIn(name: string, value: string): string {
  // Hier setzt Tailwind den Wert selbst ein statt der Variable.
  if (name.startsWith("--breakpoint-")) return `(width >= ${value})`;
  if (name.startsWith("--shadow-")) return value.split(" #")[0] ?? value;
  return `var(${name})`;
}

/** Regeln, die Tailwind für diese Klasse erzeugt. Leer, wenn es die Klasse nicht kennt. */
async function buildUtility(utility: string): Promise<string> {
  const { build } = await compile(css, {
    loadStylesheet: async (id, base) => {
      const path = createRequire(import.meta.url).resolve(`${id}/index.css`);
      return { path, base, content: readFileSync(path, "utf8") };
    },
  });
  return /^@layer utilities \{\n(.*?)^\}/ms.exec(build([utility]))?.[1] ?? "";
}

function parseTheme(source: string): Map<string, string> {
  const block = /^@theme static \{\n(.*?)^\}/ms.exec(source)?.[1] ?? "";
  const declarations = block
    .replace(/\/\*.*?\*\//gs, "")
    .matchAll(/(--[\w-]+):\s*([^;]+);/g);

  return new Map(
    [...declarations].map(([, name = "", value = ""]) => [
      name,
      // Prettier bricht lange Werte um, in der Tabelle stehen sie in einer Zeile.
      value.replace(/\s+/g, " ").replace(/\( | \)/g, (match) => match.trim()),
    ]),
  );
}

function color(name: string): string {
  const value = theme.get(`--color-${name}`);
  if (!value) throw new Error(`Unbekannte Farbe: ${name}`);
  return value;
}

/** Kontrast nach WCAG 2.2, https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio */
function contrast(a: string, b: string): number {
  const [light = 0, dark = 0] = [luminance(a), luminance(b)].sort(
    (x, y) => y - x,
  );
  return (light + 0.05) / (dark + 0.05);
}

function luminance(hex: string): number {
  const match = /^#(..)(..)(..)$/.exec(hex);
  if (!match) throw new Error(`Nur #rrggbb lässt sich prüfen, nicht ${hex}`);

  const [red = 0, green = 0, blue = 0] = match.slice(1).map((channel) => {
    const value = parseInt(channel, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
