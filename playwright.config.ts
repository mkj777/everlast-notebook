import { defineConfig, devices } from "@playwright/test";

const url = "http://localhost:3100";

export default defineConfig({
  testDir: "tests/e2e",
  // Jeder Test legt sich seinen eigenen Nutzer oder seine eigene IP an.
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI
    ? [["github"], ["html", { open: "never" }]]
    : [["list"]],
  use: { baseURL: url, trace: "retain-on-failure" },
  // Nicht jeder Test läuft doppelt: `@handy` steht an Abläufen, bei denen das Handy etwas ändert.
  projects: [
    {
      name: "desktop",
      grepInvert: /@handy/,
      use: devices["Desktop Chrome"],
    },
    {
      name: "handy",
      grep: /@handy/,
      // Touch und Mobil-Layout wie im echten Gerät, dazu die kleinste Größe, die wir unterstützen.
      use: { ...devices["Pixel 7"], viewport: { width: 375, height: 667 } },
    },
  ],
  webServer: {
    // Getestet wird der fertige Build, den scripts/check.sh vorher erzeugt.
    command: "pnpm start --port 3100",
    url,
    // Ohne Schlüssel und Kosten: Der Suchindex liegt im Arbeitsspeicher.
    env: { SEARCH_INDEX: "fake" },
  },
});
