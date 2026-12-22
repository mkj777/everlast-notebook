import { defineConfig, devices } from "@playwright/test";

const url = "http://localhost:3100";

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI
    ? [["github"], ["html", { open: "never" }]]
    : [["list"]],
  use: { baseURL: url, trace: "retain-on-failure" },
  projects: [{ name: "desktop", use: devices["Desktop Chrome"] }],
  webServer: {
    // Getestet wird der fertige Build, den scripts/check.sh vorher erzeugt.
    command: "pnpm start --port 3100",
    url,
    // Ohne Schlüssel und Kosten: Der Suchindex liegt im Arbeitsspeicher.
    env: { SEARCH_INDEX: "fake" },
  },
});
