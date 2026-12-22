import { expect } from "@playwright/test";
import { signIn, submitLogin, test } from "./test";

const HEADLINE = "Jede Antwort zeigt ihre Quelle.";

for (const [width, height] of [
  [375, 667],
  [800, 1000],
  [1440, 900],
] as const) {
  test(`Landingpage bei ${width} px: alles zu sehen, das Bild lädt, nichts steht über`, async ({
    page,
  }) => {
    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));
    await page.setViewportSize({ width, height });
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      HEADLINE,
    );
    await expect(page.getByRole("listitem")).toHaveText([
      "PDF hochladen",
      "Frage stellen",
      "Vom Zitat zur Stelle springen",
    ]);
    await expect(
      page.getByText("Zugänge legt der Betreiber an."),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Anmelden" })).toBeInViewport({
      ratio: 1,
    });
    const image = page.getByRole("img", { name: /Zitat/ });
    await image.scrollIntoViewIfNeeded();
    await expect(image).toBeInViewport();
    await expect
      .poll(() =>
        image.evaluate((element: HTMLImageElement) => element.naturalWidth),
      )
      .toBeGreaterThan(0);
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    ).toBe(0);
    // Keine Daten: Was der Browser holt, kommt von der App und nie aus der API.
    const origin = new URL(page.url()).origin;
    for (const url of requests) {
      expect(url.startsWith(origin)).toBe(true);
      expect(url).not.toContain("/api/");
    }
  });
}

test("mit der Tastatur zum Login und von dort zu den Notebooks", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("html")).not.toHaveAttribute("data-intro");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Anmelden" })).toBeFocused();
  await page.keyboard.press("Enter");
  await page.waitForURL("/login");
  // Zurück geht auch ohne den Browser.
  await page.getByRole("link", { name: "Zurück zur Startseite" }).click();
  await page.waitForURL("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(HEADLINE);
  await page.getByRole("link", { name: "Anmelden" }).click();
  await page.waitForURL("/login");
  await submitLogin(page);
  await page.waitForURL("/");
  // Die Landingpage lag vorher unter derselben Adresse und darf nicht aus dem Speicher kommen.
  await expect(
    page.getByRole("heading", { level: 1, name: "Notebooks" }),
  ).toBeVisible();
  await expect(page.getByText(HEADLINE)).toBeHidden();

  // Auch der Zurück-Button führt nicht mehr zu ihr.
  await page.goBack();
  await page.goBack();
  await expect(page.getByRole("button", { name: "Profil" })).toBeVisible();
  await expect(page.getByText(HEADLINE)).toBeHidden();
});

test("angemeldet steckt die Landingpage in keiner Antwort und blitzt nicht auf", async ({
  page,
}) => {
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (document.body?.textContent.includes("Frag deine PDFs"))
        sessionStorage.setItem("flashed", "yes");
    }).observe(document, { childList: true, subtree: true });
  });
  await signIn(page);
  const response = await page.goto("/");
  expect(await response!.text()).not.toContain(HEADLINE);
  await expect(page.getByRole("heading", { name: "Notebooks" })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("flashed"))).toBe(
    null,
  );
});

test("Suchmaschinen bekommen eine robots.txt und nicht die Login-Seite", async ({
  request,
}) => {
  const response = await request.get("/robots.txt", { maxRedirects: 0 });
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/plain");
  expect(await response.text()).toContain("User-Agent: *");
  // Frei ist nur genau diese Adresse.
  const other = await request.get("/robots.txt/x", { maxRedirects: 0 });
  expect(other.status()).toBe(303);
});
