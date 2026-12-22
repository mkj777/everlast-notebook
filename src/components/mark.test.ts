import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { STRAND } from "./mark-path";

it("mark.svg zeigt dieselben Linien wie das Zeichen in der App", () => {
  const paths = readFileSync("src/components/mark.svg", "utf8").matchAll(
    / d="([^"]+)"/g,
  );
  expect([...paths].map(([, d]) => d)).toEqual([STRAND, STRAND]);
});
