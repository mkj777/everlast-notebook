import { expect } from "@playwright/test";
import { TEST_USER } from "../../scripts/seed";
import { openProfile, signIn, submitLogin, test } from "./test";

const WRONG = "E-Mail oder Passwort ist falsch.";

test.describe("ohne Session", () => {
  for (const path of [
    "/gibt-es-nicht",
    "/notebooks/00000000-0000-4000-8000-000000000000",
    "/index",
    "/landing",
    "/_next/image?url=/x.png",
    "/_next/image?url=%2F&w=640&q=75",
  ]) {
    test(`Seite ${path} leitet auf /login um`, async ({ request }) => {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status()).toBe(303);
      expect(new URL(response.headers().location!, "http://x").pathname).toBe(
        "/login",
      );
    });
  }

  test("Seite / zeigt die Landingpage, aber nur zum Lesen", async ({
    request,
  }) => {
    const response = await request.get("/", { maxRedirects: 0 });
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toContain("no-store");
    const html = await response.text();
    expect(html).toContain("Jede Antwort zeigt ihre Quelle.");
    expect(html).not.toContain("Neues Notebook");
    const post = await request.post("/", { maxRedirects: 0 });
    expect(post.status()).toBe(303);
  });

  // Bis auf keep-alive gibt es die Routen nicht. 401 statt 404 belegt: Auch eine neue Route ist sofort geschützt.
  for (const path of [
    "/api",
    "/api/neu",
    "/api/bericht.png",
    "/api/keep-alive",
  ]) {
    test(`API-Route ${path} antwortet mit 401`, async ({ request }) => {
      expect((await request.get(path)).status()).toBe(401);
      expect((await request.post(path)).status()).toBe(401);
    });
  }
});

test("Login führt immer zur Startseite und setzt sichere Cookies", async ({
  page,
}) => {
  await page.goto("/login?next=https://example.com");
  await submitLogin(page);

  await page.waitForURL("/");
  await expect(await openProfile(page)).toContainText(TEST_USER.email);

  const cookies = await page.context().cookies();
  expect(cookies.length).toBeGreaterThan(0);
  for (const cookie of cookies)
    expect(cookie).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: "Lax",
      // Mit diesem Präfix nimmt der Browser das Cookie nur von genau dieser Adresse an. Sonst könnte eine
      // andere Subdomain dem Nutzer eine fremde Session unterschieben.
      name: expect.stringMatching(/^__Host-/),
    });
  // Mit Session kommt die Anfrage bei der (fehlenden) Route an.
  expect((await page.request.get("/api/neu")).status()).toBe(404);
  // Wer angemeldet ist, sieht das Formular nicht mehr.
  for (const path of ["/login", "/landing"]) {
    await page.goto(path);
    expect(new URL(page.url()).pathname).toBe("/");
  }
});

test("Falsches Passwort und unbekannte E-Mail ergeben dieselbe Meldung", async ({
  page,
}) => {
  await page.goto("/login");
  for (const email of [TEST_USER.email, "unbekannt@example.com"]) {
    await submitLogin(page, { email, password: "falsch" });
    // Nach der Antwort ist das Passwort leer und die E-Mail steht noch da.
    await expect(page.getByLabel("Passwort")).toHaveValue("");
    await expect(page.getByLabel("E-Mail")).toHaveValue(email);
    await expect(page.getByText(WRONG)).toBeVisible();
  }
  // Weiter nicht angemeldet.
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Anmelden" })).toBeVisible();
});

for (const [width, height] of [
  [375, 667],
  [430, 932],
  [390, 1200],
  [800, 1000],
  [1024, 600],
  [1440, 900],
] as const) {
  test(`Login bei ${width} × ${height}: Das Zeichen lässt das Formular frei, beim Fehler springt nichts`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/login");
    // Wo die Linien liegen, nicht ihre Box: Die ist größer als das, was man sieht.
    const layout = () =>
      page.evaluate(() => {
        const place = (selector: string) => {
          const { left, right, top, bottom } = document
            .querySelector(selector)!
            .getBoundingClientRect();
          return { left, right, top, bottom };
        };
        const mark = place('[data-mark="landing"]');
        const unit = (mark.right - mark.left) / 32;
        return {
          form: place("form"),
          button: place("form button"),
          lines: {
            left: mark.left + 3 * unit,
            top: mark.top + 3.5 * unit,
            bottom: mark.bottom - 3.5 * unit,
          },
          overflow:
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        };
      });
    const before = await layout();
    const { form, lines, overflow } = before;
    expect(lines.left >= form.right || lines.top >= form.bottom).toBe(true);
    // Unten schneidet das Fenster das Zeichen an.
    expect(lines.bottom).toBeGreaterThan(height);
    expect(overflow).toBe(0);

    await submitLogin(page, { ...TEST_USER, password: "falsch" });
    await expect(page.getByText(WRONG)).toBeVisible();
    expect(await layout()).toEqual(before);
  });
}

test("Nach zehn Versuchen hilft auch das richtige Passwort nicht", async ({
  page,
}) => {
  await page.goto("/login");
  for (let attempt = 1; attempt <= 10; attempt++) {
    await submitLogin(page, { ...TEST_USER, password: "falsch" });
    await expect(page.getByLabel("Passwort")).toHaveValue("");
  }
  await expect(page.getByText(WRONG)).toBeVisible();

  await submitLogin(page);
  await expect(page.getByText("Zu viele Versuche.")).toBeVisible();
});

test("Logout beendet die Session, auch der Zurück-Button zeigt nichts", async ({
  page,
  playwright,
  baseURL,
}) => {
  await signIn(page);
  // Voll laden: Nur dann kann der Browser die Seite für „Zurück“ aufheben.
  const home = await page.goto("/");
  expect(home?.headers()["cache-control"]).toContain("no-store");
  await expect(await openProfile(page)).toContainText(TEST_USER.email);
  const storageState = await page.context().storageState();

  await page.getByRole("button", { name: "Abmelden" }).click();
  await page.waitForURL("/login");
  expect(await page.context().cookies()).toEqual([]);

  await page.goBack();
  await expect(page.getByRole("link", { name: "Anmelden" })).toBeVisible();
  await expect(page.getByText(TEST_USER.email)).toHaveCount(0);

  // Vorher kopierte Cookies helfen nicht: Die Session ist auch auf dem Server beendet.
  const thief = await playwright.request.newContext({ baseURL, storageState });
  expect((await thief.get("/api/neu")).status()).toBe(401);
  await thief.dispose();
});
