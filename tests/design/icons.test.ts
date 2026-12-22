import { globSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import * as icons from "@/components/icons";
import { parseIconDoc } from "@/app/dev/tokens/icon-doc";

const source = (file: string) => readFileSync(file, "utf8");
const files = globSync("src/**/*.tsx").map((file) =>
  file.replaceAll("\\", "/"),
);

it("docs/design-system.md und icons.tsx nennen dieselben Icons", () => {
  const rules = parseIconDoc(source("docs/design-system.md"));
  expect(rules.map(({ name }) => name).sort()).toEqual(
    Object.keys(icons).sort(),
  );
});

it("Icons kommen nur über icons.tsx aus Lucide, gezeichnet sind nur Zeichen und Datei-Icon", () => {
  const having = (text: string) =>
    files.filter((file) => source(file).includes(text)).sort();
  expect(having('from "lucide-react"')).toEqual(["src/components/icons.tsx"]);
  expect(having("<svg")).toEqual([
    "src/components/file-icon.tsx",
    "src/components/mark.tsx",
    // Die Linien des Zeichens im Auftakt.
    "src/components/strands.tsx",
  ]);
});
