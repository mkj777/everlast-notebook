import { defineConfig } from "@playwright/test";
import base from "../../playwright.config";

// Nur für `pnpm landing:image`. So läuft die Aufnahme nicht bei den Browsertests mit.
export default defineConfig({
  ...base,
  testDir: ".",
  testMatch: "capture.ts",
  projects: [{ name: "landing" }],
  webServer: { ...base.webServer, cwd: "../.." } as typeof base.webServer,
});
