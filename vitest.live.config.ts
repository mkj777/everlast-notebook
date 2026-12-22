import { defineConfig } from "vitest/config";

/** Tests gegen die echte Gemini API. Sie kosten Geld und laufen deshalb nur von Hand. */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: { include: ["tests/live/**/*.live.ts"], testTimeout: 180_000 },
});
