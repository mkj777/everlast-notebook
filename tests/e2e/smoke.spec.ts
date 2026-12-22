import { expect } from "@playwright/test";
import { signIn, test } from "./test";

test("Startseite lädt ohne Fehler im Browser", async ({ page }) => {
  const fehler: string[] = [];
  page.on("pageerror", (error) => fehler.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") fehler.push(message.text());
  });

  await signIn(page);

  await expect(
    page.getByRole("heading", { level: 1, name: "everlast-notebook" }),
  ).toBeVisible();
  // Belegt, dass Tailwind die Klassen aus den Tokens erzeugt hat. Den Wert prüft tests/design.
  await expect(page.getByRole("main")).not.toHaveCSS("max-width", "none");
  expect(fehler).toEqual([]);
});

test("Musterseite gibt es nur in der Entwicklung", async ({ page }) => {
  await signIn(page);
  expect((await page.request.get("/dev/tokens")).status()).toBe(404);
});
