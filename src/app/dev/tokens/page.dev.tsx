import { readFileSync } from "node:fs";
import type { Metadata } from "next";
import { Components } from "./components";
import { parseIconDoc } from "./icon-doc";
import { Icons } from "./icons";
import { Motion } from "./motion";
import { Scene } from "./scene";
import { Contrasts, TokenGroup } from "./specimens";
import { States } from "./states";
import { parseTokenDoc } from "./token-doc";

export const metadata: Metadata = { title: "Design-Tokens" };

// Die Endung .dev.tsx kennt nur `next dev`, siehe next.config.ts.
export default function TokensPage() {
  const { tokens, contrasts } = parseTokenDoc(
    readFileSync("docs/design-tokens.md", "utf8"),
  );
  const icons = parseIconDoc(readFileSync("docs/design-system.md", "utf8"));
  const groups = [...new Set(tokens.map((token) => token.group))];

  return (
    <main className="grid grid-cols-1">
      <Scene />
      <States />
      <Motion />
      <div className="grid grid-cols-1 gap-24 px-6 py-24 tablet:px-8">
        <Icons rules={icons} />
        <Components />
        {groups.map((group) => (
          <TokenGroup
            key={group}
            title={group}
            tokens={tokens.filter((token) => token.group === group)}
          />
        ))}
        <Contrasts pairs={contrasts} />
      </div>
    </main>
  );
}
