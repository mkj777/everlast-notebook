import { randomInt } from "node:crypto";
import { expect, test as base, type Page } from "@playwright/test";
import { TEST_USER } from "../../scripts/seed";

export const test = base.extend<{ blocked: string[] }>({
  /**
   * Was die Content-Security-Policy aufgehalten hat. Bleibt die Liste nicht leer, scheitert der Test: Dann
   * sperrt die Policy etwas, das die App braucht.
   */
  blocked: [
    async ({ context }, provide) => {
      const blocked: string[] = [];
      context.on("console", (message) => {
        // Firefox schreibt es mit Bindestrichen.
        if (/content.security.policy/i.test(message.text()))
          blocked.push(message.text());
      });
      await provide(blocked);
      expect(blocked).toEqual([]);
    },
    { auto: true },
  ],
  // Jeder Test bekommt eine eigene IP. Sonst teilen sich alle das Limit für Loginversuche.
  // Playwright verlangt hier ein Objektmuster, auch wenn keine andere Fixture gebraucht wird.
  extraHTTPHeaders: async ({}, provide) => {
    const ip = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`;
    await provide({ "x-forwarded-for": ip });
  },
});

export async function submitLogin(page: Page, user = TEST_USER) {
  await page.getByLabel("E-Mail").fill(user.email);
  await page.getByLabel("Passwort").fill(user.password);
  await page.getByRole("button", { name: "Anmelden" }).click();
}

/** Das Profil zeigt, wer angemeldet ist. */
export async function openProfile(page: Page) {
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  return page.getByRole("dialog");
}

export async function signIn(page: Page) {
  await page.goto("/login");
  await submitLogin(page);
  await page.waitForURL("/");
}
