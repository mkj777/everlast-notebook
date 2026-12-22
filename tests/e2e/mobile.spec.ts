import { expect } from "@playwright/test";
import { addAnswer, addPdf, realAnswer } from "./document-setup";
import { addReadySource, createNotebook, fixture, test } from "./notebook";
import type { Page } from "./notebook";
import { openProfile } from "./test";

// Läuft nur im Projekt „handy“: 375 × 667 px, Touch.

const LANDSCAPE = { width: 667, height: 375 };
const PORTRAIT = { width: 375, height: 667 };

const field = (page: Page) => page.getByRole("textbox", { name: "Frage" });
const log = (page: Page) => page.getByRole("log", { name: "Verlauf" });
const viewer = (page: Page) => page.getByRole("region", { name: "Dokument" });
const chatTab = (page: Page) => page.getByRole("tab", { name: "Chat" });

/** Hoch und quer: Nichts läuft über, alles lässt sich mit dem Daumen treffen, und iOS zoomt beim Tippen nicht. */
async function expectFits(page: Page, view: string) {
  for (const size of [LANDSCAPE, PORTRAIT]) {
    await page.setViewportSize(size);
    // Nach dem Drehen rücken Menüs erst an ihren Platz.
    await expect
      .poll(() => page.evaluate(findProblems), {
        message: `${view}, ${size.width} px breit`,
      })
      .toEqual([]);
  }
}

function findProblems(): string[] {
  const problems: string[] = [];
  const all = [...document.querySelectorAll<HTMLElement>("*")];
  const visible = all.filter(
    (element) => element.checkVisibility() && element.clientWidth > 1,
  );
  const name = (element: Element) =>
    `${element.tagName} ${element.getAttribute("aria-label") ?? element.textContent.slice(0, 40)}`;
  for (const element of visible) {
    const { overflowX, overflowY, fontSize } = getComputedStyle(element);
    const scrolls =
      element === document.documentElement ||
      [overflowX, overflowY].some((value) => /auto|scroll/.test(value));
    if (scrolls && element.scrollWidth > element.clientWidth)
      problems.push(`läuft über: ${name(element)}`);
    if (element.matches("input, textarea") && parseFloat(fontSize) < 16)
      problems.push(`Schrift unter 16 px: ${name(element)}`);
    if (!element.matches("button, a, input, textarea, [role=menuitem]"))
      continue;
    // Marken von Zitaten sind klein, ihre Klickfläche wächst über ::after.
    const area = getComputedStyle(element, "::after");
    const box = element.getBoundingClientRect();
    const grown = area.content === "none" ? undefined : area;
    const width = Math.max(box.width, parseFloat(grown?.width ?? "0") || 0);
    const height = Math.max(box.height, parseFloat(grown?.height ?? "0") || 0);
    // Der Button gibt beim Tippen nach, und Bruchteile eines Pixels sind Rundung.
    if (width < 43.9 || height < 43.9)
      problems.push(`${width} × ${height} px: ${name(element)}`);
  }
  return problems;
}

/** So meldet iOS die Tastatur: Das Fenster bleibt gleich, nur der sichtbare Ausschnitt schrumpft und verschiebt sich. */
async function setIosKeyboard(page: Page, height: number, pageTop = 0) {
  await page.evaluate(
    ([keyboard, top]) => {
      const view = window.visualViewport!;
      const visible = document.documentElement.clientHeight - keyboard!;
      Object.defineProperty(view, "height", {
        value: visible,
        configurable: true,
      });
      Object.defineProperty(view, "pageTop", {
        value: top,
        configurable: true,
      });
      view.dispatchEvent(new Event("resize"));
    },
    [height, pageTop],
  );
}

test.describe("Handy", { tag: "@handy" }, () => {
  test("hochladen, fragen, Zitat antippen, mit „Zurück“ wieder in den Chat", async ({
    page,
    user,
  }) => {
    void user;
    await page.getByRole("button", { name: "Neues Notebook" }).tap();
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Datei hinzufügen" }).tap();
    await (await chooser).setFiles(fixture("gut.pdf"));
    await expect(page.getByRole("button", { name: /^gut PDF/ })).toBeVisible();
    const notebook = page.url();

    await chatTab(page).tap();
    await field(page).tap();
    await field(page).fill("Wie lange dauert die Rückgabe?");
    await page.getByRole("button", { name: "Frage senden" }).tap();
    // Die Tastatur geht zu und gibt den Platz für die Antwort frei.
    await expect(field(page)).not.toBeFocused();
    const mark = log(page).getByRole("button", { name: "Zitat 1" });
    await mark.tap();
    await expect(
      viewer(page).getByRole("group", { name: "Seite 1" }).locator("canvas"),
    ).toBeInViewport();
    await expect(log(page)).toBeHidden();

    await page.goBack();
    await expect(viewer(page)).toBeHidden();
    await expect(mark).toBeInViewport();
    expect(page.url()).toBe(notebook);

    // Der Pfeil räumt seinen Eintrag im Verlauf weg: Einmal „Zurück“ verlässt danach das Notebook.
    await mark.tap();
    await page.getByRole("button", { name: "Zurück zum Chat" }).tap();
    await expect(mark).toBeInViewport();
    await page.goBack();
    await expect(page).toHaveURL("/");
  });

  test("die offene Datei entfernen führt zu den Dateien, „Zurück“ zur Übersicht", async ({
    page,
    notebookId,
  }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Verträge" }).tap();
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Datei hinzufügen" }).tap();
    await (await chooser).setFiles(fixture("scan.pdf"));
    await page.getByRole("button", { name: /^scan Kein lesbarer/ }).tap();
    await page.getByRole("button", { name: "Datei entfernen" }).tap();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Datei entfernen" })
      .tap();
    await expect(page.getByText("Füge deine erste Datei hinzu")).toBeVisible();
    await expect(page).toHaveURL(`/notebooks/${notebookId}`);
    await page.goBack();
    await expect(page).toHaveURL("/");
  });

  test("nach dem Neuladen mit offenem Dokument führt einmal „Zurück“ zur Übersicht", async ({
    page,
    user,
    notebookId,
  }) => {
    await addReadySource(user.id, notebookId);
    await page.goto("/");
    await page.getByRole("link", { name: "Verträge" }).tap();
    await page.getByRole("button", { name: /PDF/ }).first().tap();
    await expect(viewer(page)).toBeVisible();

    await page.reload();
    await expect
      .poll(() => page.evaluate(() => Boolean(history.state?.document)))
      .toBe(false);
    await expect(viewer(page)).toBeHidden();
    await page.goBack();
    await expect(page).toHaveURL("/");
  });

  test("nach dem Schließen des Dokuments bleibt ein Neuladen im Notebook", async ({
    page,
    user,
    notebookId,
  }) => {
    await addReadySource(user.id, notebookId);
    await page.goto(`/notebooks/${notebookId}`);
    const file = page.getByRole("button", { name: /PDF/ }).first();
    for (const close of [
      () => page.goBack(),
      () => page.getByRole("button", { name: "Zurück zu den Dateien" }).tap(),
    ]) {
      await file.tap();
      await expect(viewer(page)).toBeVisible();
      await close();
      await expect(viewer(page)).toBeHidden();
      expect(await page.evaluate(() => Boolean(history.state?.document))).toBe(
        false,
      );
      await page.reload();
      await expect(file).toBeVisible();
      await expect(page).toHaveURL(`/notebooks/${notebookId}`);
    }
  });

  test("Login und Notebooks passen, hoch und quer", async ({
    page,
    user,
    browser,
    baseURL,
  }) => {
    const guest = await browser.newPage({ baseURL });
    await guest.goto("/login");
    await expectFits(guest, "Login");
    // Mit offener Tastatur bleibt etwa das übrig. Der Button muss sich trotzdem treffen lassen.
    await guest.setViewportSize({ width: 375, height: 380 });
    await guest.getByLabel("Passwort").tap();
    await guest.getByRole("button", { name: "Anmelden" }).tap({ trial: true });
    await guest.close();

    await expect(page.getByText("Leg dein erstes Notebook an")).toBeVisible();
    await expectFits(page, "ohne Notebooks");
    for (const title of ["lang ".repeat(23), "x".repeat(100), "Kurz"])
      await createNotebook(user.id, title.trim());
    await page.reload();
    await expect(page.getByRole("listitem")).toHaveCount(3);
    await expectFits(page, "Liste");

    const options = page.getByRole("button", { name: "Optionen für Kurz" });
    await options.tap();
    await expect(page.getByRole("menu")).toBeVisible();
    await expectFits(page, "Menü");
    await page.getByRole("menuitem", { name: "Löschen" }).tap();
    await expectFits(page, "Dialog");
    await page.getByRole("button", { name: "Abbrechen" }).tap();
    await options.tap();
    await page.getByRole("menuitem", { name: "Umbenennen" }).tap();
    await expect(page.getByRole("textbox", { name: "Titel" })).toBeFocused();
    await expectFits(page, "Umbenennen");
    await page.keyboard.press("Escape");
    await openProfile(page);
    await expectFits(page, "Profil");
    await page.goto("/notebooks/gibt-es-nicht");
    await expectFits(page, "Notebook fehlt");
  });

  test("Dateien, Chat und Dokument passen, hoch und quer", async ({
    page,
    user,
    notebookId,
  }) => {
    await page.goto(`/notebooks/${notebookId}`);
    await expect(page.getByText("Füge deine erste Datei hinzu")).toBeVisible();
    await expectFits(page, "ohne Dateien");
    // Quer ist wenig Platz. Was unten nicht mehr hinpasst, muss man erreichen.
    await page.setViewportSize(LANDSCAPE);
    await page.getByRole("button", { name: "Datei hinzufügen" }).tap();
    await page.getByRole("button", { name: "Profil" }).tap({ trial: true });

    const bdsg = await addPdf(
      user.id,
      notebookId,
      "tests/fixtures/retrieval/bdsg.pdf",
      { name: "Bundesdatenschutzgesetz", pages: 46 },
    );
    for (let count = 0; count < 8; count++)
      await addReadySource(
        user.id,
        notebookId,
        `${"Datei_".repeat(count)}.pdf`,
      );
    const answer = realAnswer("bdsg-kamera", { bdsg });
    await addAnswer(user.id, notebookId, "Kamera?", answer);
    await page.reload();
    await expect(log(page)).toBeVisible();
    await expectFits(page, "Chat");

    await page.getByRole("tab", { name: "Dateien" }).tap();
    await expectFits(page, "Dateien");
    await page.setViewportSize(LANDSCAPE);
    await page
      .getByRole("button", { name: /^(Datei_){7} PDF/ })
      .tap({ trial: true });
    await page.getByRole("button", { name: "Profil" }).tap({ trial: true });

    await page.setViewportSize(PORTRAIT);
    await chatTab(page).tap();
    await log(page).getByRole("button", { name: "Zitat 1" }).first().tap();
    const passage = viewer(page).locator("[data-current]").first();
    await expect(passage).toBeInViewport();
    await expectFits(page, "Dokument");
    // Beim Drehen bleibt die Stelle im Bild, auf dem Weg dorthin und zurück.
    for (const size of [LANDSCAPE, PORTRAIT]) {
      await page.setViewportSize(size);
      await expect(passage).toBeInViewport();
    }
  });

  test("das Eingabefeld bleibt über der Tastatur", async ({
    page,
    user,
    notebookId,
  }) => {
    const source = await addReadySource(user.id, notebookId);
    await addAnswer(user.id, notebookId, "Wie lange?", {
      text: "Vierzehn Tage. ".repeat(40),
      citations: [
        {
          sourceId: source,
          page: 1,
          quotedText: "Vierzehn Tage.",
          excerpt: "Vierzehn Tage.",
          positions: [13],
        },
      ],
    });
    await page.goto(`/notebooks/${notebookId}`);
    await field(page).tap();
    await field(page).fill("Eine Frage über mehrere Zeilen. ".repeat(6));
    const send = page.getByRole("button", { name: "Frage senden" });
    /** Ganz zu sehen zwischen `top` und `bottom`. */
    const expectBetween = async (top: number, bottom: number) => {
      for (const part of [field(page), send])
        await expect(async () => {
          const box = (await part.boundingBox())!;
          expect(box.y).toBeGreaterThanOrEqual(top);
          expect(box.y + box.height).toBeLessThanOrEqual(bottom);
        }).toPass({ timeout: 5_000 });
    };

    // Android: Die Tastatur verkleinert das Fenster, siehe `interactiveWidget`.
    await expect(page.locator("meta[name=viewport]")).toHaveAttribute(
      "content",
      /interactive-widget=resizes-content/,
    );
    await page.setViewportSize({ width: 375, height: 340 });
    await expectBetween(0, 340);
    await expect(log(page)).toBeInViewport();
    // Quer bleibt nur ein schmaler Streifen.
    await page.setViewportSize({ width: 667, height: 160 });
    await expectBetween(0, 160);
    await page.setViewportSize(PORTRAIT);

    // Auch beim Umbenennen: Der Titel steht in der Kopfzeile, und die fällt sonst im schmalen Streifen weg.
    await page.getByRole("heading", { level: 1 }).getByRole("button").tap();
    const title = page.getByRole("textbox", { name: "Titel" });
    await page.setViewportSize({ width: 667, height: 160 });
    await expect(title).toBeFocused();
    await expect(title).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Escape");
    await page.setViewportSize(PORTRAIT);

    // iOS: Die Tastatur verdeckt 300 px, und Safari hat die Seite um 250 px verschoben.
    await setIosKeyboard(page, 300, 250);
    await expectBetween(250, 250 + 367);
    await expect(chatTab(page)).toBeInViewport({ ratio: 0.99 });
    expect((await chatTab(page).boundingBox())!.y).toBeGreaterThanOrEqual(250);
    await setIosKeyboard(page, 0);
    await expectBetween(500, 667);

    // Die Tastatur geht erst zu, wenn das Notebook schon verlassen ist. Zurück ist es wieder ganz da.
    await page.goto("/");
    await page.getByRole("link", { name: "Verträge" }).tap();
    await field(page).tap();
    await setIosKeyboard(page, 300, 250);
    await expectBetween(250, 250 + 367);
    await page.goBack();
    await expect(page).toHaveURL("/");
    await setIosKeyboard(page, 0);
    await page.goForward();
    await expectBetween(500, 667);
    // Nicht nach unten verschoben: Kopfzeile und Reiter stehen wieder ganz oben.
    await expect(chatTab(page)).toBeInViewport();
    expect((await chatTab(page).boundingBox())!.y).toBeLessThan(110);
  });
});
