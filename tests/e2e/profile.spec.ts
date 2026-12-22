import { expect } from "@playwright/test";
import { addAnswer, addPdf, realAnswer } from "./document-setup";
import { addReadySource, test, type Page } from "./notebook";
import { openProfile } from "./test";

const BDSG = "tests/fixtures/retrieval/bdsg.pdf";

/** Eine Antwort, deren Zitat ein echtes PDF öffnet. */
async function addCitedPdf(userId: string, notebookId: string) {
  const bdsg = await addPdf(userId, notebookId, BDSG, {
    name: "Bundesdatenschutzgesetz",
    pages: 46,
  });
  const answer = realAnswer("bdsg-kamera", { bdsg });
  await addAnswer(userId, notebookId, "Kamera?", answer);
}

const profile = (page: Page) =>
  page.getByRole("button", { name: "Profil", exact: true });

test("öffnen und schließen mit Tastatur und Maus, der Fokus kehrt zurück", async ({
  page,
  user,
  notebookId,
}) => {
  for (const path of ["/", `/notebooks/${notebookId}`]) {
    await page.goto(path);
    const popup = page.getByRole("dialog", { name: user.email });
    await expect(page.getByText(user.email)).toHaveCount(0);

    await profile(page).focus();
    await page.keyboard.press("Enter");
    await expect(popup).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Abmelden" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(popup).toHaveCount(0);
    await expect(profile(page)).toBeFocused();

    await profile(page).click();
    await expect(popup).toBeVisible();
    // Auf den leeren Rand. Was selbst den Fokus nimmt, etwa der Verlauf, behält ihn.
    await page.mouse.click(5, 400);
    await expect(popup).toHaveCount(0);
    await expect(profile(page)).toBeFocused();
  }
});

for (const [width, height] of [
  [375, 700],
  [800, 1000],
  [1440, 900],
] as const) {
  test(`bei ${width} px: oben rechts, im Notebook unten links in der Seitenleiste`, async ({
    page,
    user,
    notebookId,
  }) => {
    await page.setViewportSize({ width, height });
    const topRight = { x: width - 60, y: 16, width: 44, height: 44 };
    const bottomLeft = { x: 20, y: height - 64, width: 44, height: 44 };

    await page.goto("/");
    await expect(profile(page)).toBeVisible();
    expect(await profile(page).boundingBox()).toEqual(topRight);
    await page.goto("/notebooks/gibt-es-nicht");
    await expect(page.getByText("Dieses Notebook gibt es nicht")).toBeVisible();
    expect(await profile(page).boundingBox()).toEqual(topRight);

    await page.goto(`/notebooks/${notebookId}`);
    await expect(page.getByText("Füge deine erste Datei hinzu")).toBeVisible();
    expect(await profile(page).boundingBox()).toEqual(bottomLeft);

    // Mehr Kacheln, als hineinpassen: Sie scrollen über dem Button, nicht darunter.
    for (let count = 0; count < 14; count++)
      await addReadySource(user.id, notebookId, `Vertrag ${count}.pdf`);
    await page.reload();
    const tiles = page.getByRole("button", { name: /^Vertrag \d+ PDF/ });
    await expect(tiles).toHaveCount(14);
    await tiles.last().scrollIntoViewIfNeeded();
    // Ein Klick käme an, nichts liegt darüber.
    await tiles.last().click({ trial: true });
    expect(await profile(page).boundingBox()).toEqual(bottomLeft);

    const popup = await openProfile(page);
    await expect(popup).toBeInViewport({ ratio: 1 });
    await popup
      .getByRole("button", { name: "Abmelden" })
      .click({ trial: true });
  });
}

test("Escape schließt erst das Profil, das Dokument bleibt offen", async ({
  page,
  user,
  notebookId,
}) => {
  await addCitedPdf(user.id, notebookId);
  await page.goto(`/notebooks/${notebookId}`);
  await page.getByRole("button", { name: "Zitat 1" }).first().click();
  const viewer = page.getByRole("region", { name: "Dokument", exact: true });
  await expect(viewer).toBeVisible();

  await openProfile(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(profile(page)).toBeFocused();
  await expect(viewer).toBeVisible();

  await viewer.focus();
  await page.keyboard.press("Escape");
  await expect(viewer).toBeHidden();
});

test("im Notebook abmelden: ein Doppelklick schickt es einmal, „Zurück“ zeigt nichts", async ({
  page,
  notebookId,
}) => {
  await page.goto(`/notebooks/${notebookId}`);
  // Solange die Navigation angehalten ist, kommt Playwright nicht an die Seite. Sie merkt es sich selbst.
  await page.evaluate(() => {
    setInterval(() => {
      const curtain = document.querySelector("body > div > [role=status]");
      if (curtain && !document.querySelector("[role=dialog]"))
        sessionStorage.setItem("curtain", curtain.textContent);
    }, 20);
  });
  let sent = 0;
  await page.route("**/logout", async (route) => {
    sent++;
    // Solange der Server arbeitet, schließt sich das Profil. Abgemeldet wird trotzdem.
    await page.keyboard.press("Escape");
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  await openProfile(page);
  await page.getByRole("button", { name: "Abmelden" }).dblclick();
  await page.waitForURL("/login");
  expect(sent).toBe(1);
  expect(await page.evaluate(() => sessionStorage.getItem("curtain"))).toBe(
    "Du wirst abgemeldet",
  );

  await page.goBack();
  await expect(page.getByRole("heading", { name: "Anmelden" })).toBeVisible();
  await expect(page.getByText("Verträge")).toHaveCount(0);
});

test("holt der Browser das Notebook aus seinem Speicher, entscheidet der Server neu", async ({
  page,
  notebookId,
}) => {
  await page.goto(`/notebooks/${notebookId}`);
  await expect(profile(page)).toBeVisible();
  await page.context().clearCookies();
  // Das Profil ist dabei geschlossen. Chromium hebt Seiten im Test nicht auf, deshalb nachgestellt.
  await expect(async () => {
    await page.evaluate(() =>
      dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })),
    );
    await expect(page).toHaveURL("/login", { timeout: 1000 });
  }).toPass();
});

test("auf dem Handy passt auch eine lange E-Mail-Adresse ins Profil", async ({
  page,
  user,
  notebookId,
}) => {
  await page.setViewportSize({ width: 375, height: 700 });
  for (const path of ["/", `/notebooks/${notebookId}`]) {
    await page.goto(path);
    const popup = await openProfile(page);
    // Die Adresse des Testnutzers hat 48 Zeichen ohne Leerzeichen.
    await expect(popup.getByText(user.email)).toBeVisible();
    await expect(popup).toBeInViewport({ ratio: 1 });
    expect(
      await popup.evaluate(
        (element) => element.scrollWidth - element.clientWidth,
      ),
    ).toBeLessThanOrEqual(0);
  }
});
