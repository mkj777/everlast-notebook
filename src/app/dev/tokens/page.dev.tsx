import { readFileSync } from "node:fs";
import type { Metadata } from "next";
import { Scene, States } from "./scene";
import { Contrasts, TokenGroup } from "./specimens";
import { parseTokenDoc } from "./token-doc";

export const metadata: Metadata = { title: "Design-Tokens" };

// Die Endung .dev.tsx kennt nur `next dev`, siehe next.config.ts.
export default function TokensPage() {
  const { tokens, contrasts } = parseTokenDoc(
    readFileSync("docs/design-tokens.md", "utf8"),
  );
  const groups = [...new Set(tokens.map((token) => token.group))];

  return (
    <main className="mx-auto grid grid-cols-1 max-w-[90rem] gap-16 px-4 py-12 tablet:px-6">
      <header className="grid max-w-reading gap-4">
        <h1 className="text-display">Design-Tokens</h1>
        <p>
          Oben die Tokens im Zusammenspiel, darunter jedes einzeln. Namen, Werte
          und Texte kommen aus <code>docs/design-tokens.md</code>, die Farben
          und Maße aus dem Theme.
        </p>
      </header>

      <Scene />
      <States />

      {groups.map((group) => (
        <TokenGroup
          key={group}
          title={group}
          tokens={tokens.filter((token) => token.group === group)}
        >
          {group === "Farben" && <Contrasts pairs={contrasts} />}
        </TokenGroup>
      ))}
    </main>
  );
}
