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
  // Belegt, dass Tailwind die Klassen erzeugt hat: max-w-2xl sind 42rem.
  await expect(page.getByRole("main")).toHaveCSS("max-width", "672px");
  expect(fehler).toEqual([]);
});
