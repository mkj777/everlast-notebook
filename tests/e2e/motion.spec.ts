import { expect } from "@playwright/test";
import { FAREWELL, REPLAY } from "../../src/components/intro-script";
import { openProfile, signIn, submitLogin, test } from "./test";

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

for (const [width, height] of [
  [375, 812],
  [800, 1013],
  [1440, 813],
] as const) {
  test(`Auftakt landet bei ${width} × ${height} genau auf dem Zeichen`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => {
      // Wo Mitte und eine Einheit der Zeichnung auf dem Bildschirm liegen.
      const place = (selector: string) => {
        const svg = document.querySelector<SVGSVGElement>(selector)!;
        const matrix = svg.getScreenCTM()!;
        const { x, y } = new DOMPoint(16, 16).matrixTransform(matrix);
        return [x, y, matrix.a].map((value) => Math.round(value * 10) / 10);
      };
      // Am `window` vor dem Skript des Auftakts, das die Fläche danach ausblendet.
      addEventListener(
        "animationend",
        ({ animationName }) => {
          if (animationName === "land")
            document.documentElement.dataset.landed = JSON.stringify([
              place("[data-intro-overlay] svg"),
              place('[data-mark="landing"]'),
            ]);
        },
        true,
      );
    });
    await page.goto("/login");
    const landed = await page
      .locator("html[data-landed]")
      .getAttribute("data-landed");
    const [flown, target] = JSON.parse(landed!) as [number[], number[]];
    for (const [index, value] of target.entries())
      expect(Math.abs(flown[index]! - value)).toBeLessThan(0.5);
  });
}

test("Mit reduzierter Bewegung hält der Auftakt niemanden auf", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/login");
  // Alles in einem Schritt, sonst wäre der Auftakt je nach Rechner schon vorbei.
  const result = await page.evaluate((replay) => {
    const { dataset } = document.documentElement;
    dispatchEvent(new Event(replay));
    const { x, y } = document
      .querySelector('input[name="email"]')!
      .getBoundingClientRect();
    const phase = dataset.intro;
    const hit = document.elementFromPoint(x + 5, y + 5)?.tagName;
    dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    return { phase, hit, after: dataset.intro };
  }, REPLAY);
  expect(result).toEqual({ phase: "calm", hit: "INPUT", after: "skip" });
  await expect(page.locator("html")).not.toHaveAttribute("data-intro");
});

test("Nach dem Abmelden laufen die Linien dort weiter, wo sie waren", async ({
  page,
}) => {
  await page.addInitScript((farewell) => {
    sessionStorage.setItem(farewell, String(Date.now() - 100));
    // `elapsedTime` ist beim Start die Zeit, die der negative Versatz überspringt.
    addEventListener("animationstart", ({ animationName, elapsedTime }) => {
      if (animationName !== "part") return;
      const { dataset } = document.documentElement;
      dataset.skipped ??= String(elapsedTime);
      const mark = document.querySelector('[data-mark="landing"]')!;
      dataset.mark ??= getComputedStyle(mark).opacity;
    });
  }, FAREWELL);
  await page.goto("/login");
  const skipped = await page
    .locator("html[data-skipped]")
    .getAttribute("data-skipped");
  expect(Number(skipped)).toBeGreaterThanOrEqual(0.1);
  // Das große Zeichen wartet, bis sie draußen sind. Sonst wären kurz zwei zu sehen.
  await expect(page.locator("html")).toHaveAttribute("data-mark", "0");
  await expect(page.locator('[data-mark="landing"]')).toHaveCSS("opacity", "1");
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
  await openProfile(page);
  await page.getByRole("button", { name: "Abmelden" }).click();
  await expect(page).toHaveURL("/login");
});

test("Das Zeichen wächst aus der Landingpage und wandert nach dem Anmelden zurück", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = (update) => {
      const transition = start(update);
      void transition.ready.then(() => {
        const mark = document
          .getAnimations()
          .map(({ effect }) => effect as KeyframeEffect)
          .find(
            ({ pseudoElement }) =>
              pseudoElement === "::view-transition-group(mark)",
          );
        // Der Start der Bewegung ist die Größe auf der alten Seite.
        const from = mark?.getKeyframes()[0]?.width;
        if (from) document.documentElement.dataset.flight = String(from);
      });
      return transition;
    };
  });
  const root = page.locator("html");
  await page.goto("/");
  await expect(root).not.toHaveAttribute("data-intro");
  await page.getByRole("link", { name: "Anmelden" }).click();
  await expect(root).toHaveAttribute("data-flight", "32px");
  await page.waitForURL("/login");
  await submitLogin(page);
  await page.waitForURL("/");
  await expect
    .poll(async () => parseFloat((await root.getAttribute("data-flight"))!))
    .toBeGreaterThan(300);
});

test("Das Icon im Tab lädt auch ohne Session", async ({ page, request }) => {
  await page.goto("/login");
  const href = await page.locator('link[rel="icon"]').getAttribute("href");
  const response = await request.get(href!, { maxRedirects: 0 });
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("image/svg+xml");
});
