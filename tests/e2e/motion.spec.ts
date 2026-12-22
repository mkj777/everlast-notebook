import { expect } from "@playwright/test";
import { FAREWELL } from "../../src/components/intro-script";
import { signIn, test } from "./test";

test("Auftakt läuft einmal pro Sitzung von selbst zu Ende", async ({
  page,
}) => {
  await page.goto("/login");
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-intro", /./);
  // Die Seite ist dahinter schon da.
  await expect(page.getByLabel("E-Mail")).toBeVisible();
  await expect(root).not.toHaveAttribute("data-intro");

  await page.reload();
  await expect(page.getByLabel("E-Mail")).toBeVisible();
  await expect(root).not.toHaveAttribute("data-intro");
});

for (const [name, skip] of [
  ["Klick", (page) => page.mouse.click(5, 5)],
  ["Taste", (page) => page.keyboard.press("Escape")],
] satisfies [string, (page: import("@playwright/test").Page) => unknown][]) {
  test(`${name} überspringt den Auftakt`, async ({ page }) => {
    await page.goto("/login");
    // Hält die Linien an: Ohne Überspringen endet der Auftakt dann nie.
    await page.evaluate(() => {
      for (const animation of document.getAnimations()) animation.pause();
    });
    await skip(page);
    await expect(page.locator("html")).not.toHaveAttribute("data-intro");
  });
}

test("Nach dem Abmelden laufen die Linien dort weiter, wo sie waren", async ({
  page,
}) => {
  await page.addInitScript((farewell) => {
    sessionStorage.setItem(farewell, String(Date.now() - 100));
    // `elapsedTime` ist beim Start die Zeit, die der negative Versatz überspringt.
    addEventListener("animationstart", ({ animationName, elapsedTime }) => {
      if (animationName === "part")
        document.documentElement.dataset.skipped ??= String(elapsedTime);
    });
  }, FAREWELL);
  await page.goto("/login");
  const skipped = await page
    .locator("html[data-skipped]")
    .getAttribute("data-skipped");
  expect(Number(skipped)).toBeGreaterThanOrEqual(0.1);
});

test("Mit reduzierter Bewegung bewegt sich nichts", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/login");
  const moving = await page.evaluate(() =>
    document
      .getAnimations()
      .map((animation) => (animation as CSSAnimation).animationName)
      .filter((animation) => animation !== "leave"),
  );
  expect(moving).toEqual([]);
  await expect(page.locator("html")).not.toHaveAttribute("data-intro");

  await signIn(page);
  await page.getByRole("button", { name: "Abmelden" }).click();
  await expect(page).toHaveURL("/login");
});

test("Das Icon im Tab lädt auch ohne Session", async ({ page, request }) => {
  await page.goto("/login");
  const href = await page.locator('link[rel="icon"]').getAttribute("href");
  const response = await request.get(href!, { maxRedirects: 0 });
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("image/svg+xml");
});
