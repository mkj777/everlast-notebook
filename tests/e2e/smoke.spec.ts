import { expect, test } from "@playwright/test";

test("Startseite lädt ohne Fehler im Browser", async ({ page }) => {
  const fehler: string[] = [];
  page.on("pageerror", (error) => fehler.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") fehler.push(message.text());
  });

  await page.goto("/");

  await expect(
    page.getByRole("heading", { level: 1, name: "everlast-notebook" }),
  ).toBeVisible();
  // Belegt, dass Tailwind die Klassen aus den Tokens erzeugt hat. Den Wert prüft tests/design.
  await expect(page.getByRole("main")).not.toHaveCSS("max-width", "none");
  expect(fehler).toEqual([]);
});

test("Musterseite gibt es nur in der Entwicklung", async ({ request }) => {
  expect((await request.get("/dev/tokens")).status()).toBe(404);
});
