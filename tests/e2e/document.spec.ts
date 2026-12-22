import { writeFile } from "node:fs/promises";
import { expect } from "@playwright/test";
import type { Citation } from "@/modules/conversation/domain/exchange";
import { addAnswer, addPdf, invoiceAnswer, realAnswer } from "./document-setup";
import { fixture, test, type Page } from "./notebook";

const viewer = (page: Page) => page.getByRole("region", { name: "Dokument" });
const pageOf = (page: Page, number: number) =>
  viewer(page).getByRole("group", { name: `Seite ${number}`, exact: true });
/** Die Rechtecke der offenen Stelle. */
const mark = (page: Page) => viewer(page).locator("[data-current]");
const exchange = (page: Page, question: string) =>
  page
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { name: question }) });
const cite = (page: Page, question: string, number = 1) =>
  exchange(page, question)
    .getByRole("button", { name: `Zitat ${number}` })
    .first();

const LAW = { name: "Bundesdatenschutzgesetz", pages: 46 };
const PAPER = { name: "Ragas", pages: 8 };
const retrieval = (name: string) => `tests/fixtures/retrieval/${name}.pdf`;

/** Was die Rechtecke wirklich überdecken, gelesen aus dem Text der Seite. */
const covered = (page: Page) =>
  mark(page).evaluateAll((rects) =>
    rects
      .flatMap((rect) => {
        const { left, top, right, bottom } = rect.getBoundingClientRect();
        return [...rect.parentElement!.querySelectorAll(".pdf-text span")]
          .filter((span) => {
            const box = span.getBoundingClientRect();
            const middle = (box.top + box.bottom) / 2;
            return (
              middle > top &&
              middle < bottom &&
              box.left < right - 2 &&
              box.right > left + 2
            );
          })
          .map((span) => span.textContent);
      })
      .join(" "),
  );

test("vom Zitat zur Stelle, blättern, schließen, auch nach dem Neuladen", async ({
  page,
  user,
  notebookId,
}) => {
  const bdsg = await addPdf(user.id, notebookId, retrieval("bdsg"), LAW);
  await addAnswer(
    user.id,
    notebookId,
    "Kamera?",
    realAnswer("bdsg-kamera", { bdsg }),
  );
  const loaded: string[] = [];
  page.on("request", (request) => loaded.push(request.url()));
  await page.goto(`/notebooks/${notebookId}`);
  await expect(cite(page, "Kamera?")).toBeVisible();
  await page.waitForLoadState("networkidle");
  // pdf.js kommt erst, wenn es jemand braucht.
  expect(loaded.filter((url) => url.includes("pdf.worker"))).toEqual([]);

  await cite(page, "Kamera?").click();
  await expect(pageOf(page, 7)).toBeInViewport();
  await expect(mark(page).first()).toBeInViewport();
  expect(await covered(page)).toContain("Die Beobachtung öffentlich");
  await expect(viewer(page)).toContainText("Seite 7 von 46");
  await expect(cite(page, "Kamera?")).toHaveAttribute("aria-current", "true");
  expect(loaded.some((url) => url.includes("pdf.worker"))).toBe(true);

  await viewer(page).getByRole("button", { name: "Nächste Stelle" }).click();
  await expect(viewer(page)).toContainText("Stelle 2 von 2");
  await expect(cite(page, "Kamera?", 2)).toHaveAttribute(
    "aria-current",
    "true",
  );
  await expect
    .poll(() => covered(page))
    .toContain("(2) Der Umstand der Beobachtung und der Name");

  await page.reload();
  // Der Beleg führt an dieselbe Stelle wie die Marke. Hier nur mit der Tastatur.
  const reference = exchange(page, "Kamera?")
    .getByRole("listitem")
    .first()
    .getByRole("button");
  await reference.focus();
  await page.keyboard.press("Enter");
  await expect(mark(page).first()).toBeInViewport();
  const scroller = viewer(page).getByRole("region", { name: LAW.name });
  await expect(scroller).toBeFocused();
  await expect(viewer(page).getByRole("status").first()).toContainText(
    "Zitat 1 ist markiert, Seite 7",
  );
  await page.keyboard.press("Escape");
  await expect(viewer(page)).toBeHidden();
  await expect(reference).toBeFocused();
});

test("die Aussage steht auf der Folgeseite oder geht dort weiter", async ({
  page,
  user,
  notebookId,
}) => {
  const [bdsg, ragas] = await Promise.all([
    addPdf(user.id, notebookId, retrieval("bdsg"), LAW),
    addPdf(user.id, notebookId, retrieval("ragas"), PAPER),
  ]);
  await addAnswer(
    user.id,
    notebookId,
    "Tabelle?",
    realAnswer("folge-gptscore", { ragas }),
  );
  await addAnswer(
    user.id,
    notebookId,
    "Diebstahl?",
    realAnswer("bdsg-diebstahl", { bdsg }),
  );
  await page.goto(`/notebooks/${notebookId}`);

  await cite(page, "Tabelle?").click();
  await expect(viewer(page)).toContainText("Seite 5 von 8");
  await expect(mark(page).first()).toBeInViewport();
  expect(await covered(page)).toContain("GPT Score");

  await cite(page, "Diebstahl?").click();
  await expect(pageOf(page, 18).locator("[data-current]")).toHaveCount(2);
  await expect(pageOf(page, 19).locator("[data-current]")).toHaveCount(2);
  expect(await covered(page)).not.toContain("Seite 18");
});

test("zwei Aussagen aus einem Abschnitt führen zu zwei Stellen", async ({
  page,
  user,
  notebookId,
}) => {
  const id = await addPdf(user.id, notebookId, retrieval("rechnung"), {
    name: "Rechnung",
    pages: 1,
  });
  await addAnswer(
    user.id,
    notebookId,
    "Fällt dir etwas auf?",
    invoiceAnswer(id),
  );
  await page.goto(`/notebooks/${notebookId}`);
  const references = exchange(page, "Fällt dir etwas auf?").getByRole(
    "listitem",
  );
  await expect(references).toHaveCount(2);

  await cite(page, "Fällt dir etwas auf?").click();
  await expect
    .poll(() => covered(page))
    .toMatch(/^5\. E-Mail-Versand, Abbonements .*453,00 EUR\s*$/);
  await expect(references.first()).toContainText("5. E-Mail-Versand");

  await cite(page, "Fällt dir etwas auf?", 2).click();
  await expect.poll(() => covered(page)).toMatch(/^Zahlungsbedingungen: /);
  expect(await covered(page)).not.toContain("Abbonements");
  await expect(references.last()).toContainText("innerhalb von 7 Tagen");
});

/** Ein Zitat, das es so in keiner Datei gibt. */
const invented = (sourceId: string, page = 1): Citation => ({
  sourceId,
  page,
  quotedText: "Die Kaution wird nach sechs Monaten verzinst zurückgezahlt.",
  excerpt: "Die Kaution wird nach sechs Monaten verzinst zurückgezahlt.",
  positions: [5],
});

test("aus der Übersicht zurück: Das Dokument ist noch offen, an derselben Stelle", async ({
  page,
  user,
  notebookId,
}) => {
  const bdsg = await addPdf(user.id, notebookId, retrieval("bdsg"), LAW);
  await addAnswer(
    user.id,
    notebookId,
    "Kamera?",
    realAnswer("bdsg-kamera", { bdsg }),
  );
  await page.goto("/");
  const notebook = page.getByRole("link", { name: "Verträge" });
  await notebook.click();
  await cite(page, "Kamera?").click();
  await expect(mark(page).first()).toBeInViewport();

  // Next.js versteckt das Notebook nur. Dabei schließt sich das PDF, der Rest bleibt.
  await page.getByRole("link", { name: "Zurück zu den Notebooks" }).click();
  await notebook.click();
  await expect(mark(page).first()).toBeInViewport();
  expect(await covered(page)).toContain("Die Beobachtung öffentlich");

  await page.goBack();
  await expect(notebook).toBeVisible();
  await page.goForward();
  await expect(mark(page).first()).toBeInViewport();

  // Ohne Zitat beginnt die Datei wieder vorn, und die Kopfzeile sagt es auch.
  const first = viewer(page).getByText("Seite 1 von 46", { exact: true });
  await page
    .getByRole("button", { name: /^Bundesdatenschutzgesetz P/ })
    .click();
  await expect(pageOf(page, 1)).toBeInViewport();
  await viewer(page)
    .getByRole("region", { name: LAW.name })
    .evaluate((view) => view.scrollTo({ top: 9000, behavior: "instant" }));
  await expect(first).toBeHidden();
  await page.getByRole("link", { name: "Zurück zu den Notebooks" }).click();
  await notebook.click();
  await expect(pageOf(page, 1)).toBeInViewport();
  await expect(first).toBeVisible();
});

test("nicht zu finden: Die Seite erscheint, dazu der Auszug", async ({
  page,
  user,
  notebookId,
}) => {
  const id = await addPdf(user.id, notebookId, retrieval("ragas"), PAPER);
  await addAnswer(user.id, notebookId, "Kaution?", {
    text: "Sechs Monate.",
    citations: [invented(id, 3)],
  });
  await page.goto(`/notebooks/${notebookId}`);
  await cite(page, "Kaution?").click();
  await expect(pageOf(page, 3).locator("canvas")).toBeInViewport();
  await expect(viewer(page)).toContainText("Seite 3 von 8");
  await expect(viewer(page).getByRole("status").first()).toContainText(
    "verzinst zurückgezahlt.Ließ sich nicht markieren. Der Abschnitt beginnt auf Seite 3.",
  );
  await expect(mark(page)).toHaveCount(0);
});

test("ohne Zitat über die Kachel: von vorn, ohne Stellen", async ({
  page,
  user,
  notebookId,
}) => {
  const bdsg = await addPdf(user.id, notebookId, retrieval("bdsg"), LAW);
  await addAnswer(
    user.id,
    notebookId,
    "Kamera?",
    realAnswer("bdsg-kamera", { bdsg }),
  );
  await page.goto(`/notebooks/${notebookId}`);
  const tile = page.getByRole("button", { name: /^Bundesdatenschutzgesetz P/ });
  await tile.focus();
  await page.keyboard.press("Enter");
  await expect(pageOf(page, 1).locator("canvas")).toBeInViewport();
  await expect(viewer(page).locator("[data-passage]")).toHaveCount(0);
  await expect(
    viewer(page).getByRole("button", { name: "Nächste Stelle" }),
  ).toHaveCount(0);
  await page.keyboard.press("End");
  await expect(viewer(page)).toContainText("Seite 46 von 46");
  await page.keyboard.press("Escape");
  await expect(tile).toBeFocused();
});

test("über die Kachel beginnt jede Datei wieder vorn, auch wenn sie schon offen ist", async ({
  page,
  user,
  notebookId,
}) => {
  const [bdsg] = await Promise.all([
    addPdf(user.id, notebookId, retrieval("bdsg"), LAW),
    addPdf(user.id, notebookId, retrieval("ragas"), PAPER),
  ]);
  await addAnswer(
    user.id,
    notebookId,
    "Kamera?",
    realAnswer("bdsg-kamera", { bdsg }),
  );
  await page.goto(`/notebooks/${notebookId}`);
  const law = page.getByRole("button", { name: /^Bundesdatenschutzgesetz P/ });
  const paper = page.getByRole("button", { name: /^Ragas P/ });
  await cite(page, "Kamera?").click();
  await expect(mark(page).first()).toBeInViewport();
  await law.click();
  await expect(pageOf(page, 1).locator("canvas")).toBeInViewport();
  await expect(viewer(page)).toContainText("Seite 1 von 46");

  // Die Kopfzeile merkt sich die Seite nicht über den Wechsel hinweg.
  await paper.click();
  await expect(pageOf(page, 1).locator("canvas")).toBeInViewport();
  await page.keyboard.press("End");
  await expect(viewer(page)).toContainText("Seite 8 von 8");
  await law.click();
  await expect(viewer(page)).toContainText("Seite 1 von 46");
  await expect(pageOf(page, 1).locator("canvas")).toBeInViewport();
  await paper.click();
  await expect(pageOf(page, 1).locator("canvas")).toBeInViewport();
  await expect(viewer(page)).toContainText("Seite 1 von 8");
});

test("beim Laden weitergescrollt: Zu sehen ist die Seite, sobald sie fertig ist", async ({
  page,
  user,
  notebookId,
}, info) => {
  const path = info.outputPath("langsam.pdf");
  await writeFile(path, SLOW_FIRST_PAGE);
  await addPdf(user.id, notebookId, path, { name: "langsam", pages: 2 });
  await page.goto(`/notebooks/${notebookId}`);
  await page.getByRole("button", { name: /^langsam PDF/ }).click();
  // Seite 2 liegt in der Nähe und ist lange vor Seite 1 gezeichnet.
  await expect(pageOf(page, 2).locator("canvas")).toHaveCount(1);
  await viewer(page)
    .getByRole("region", { name: "langsam" })
    .evaluate((view) =>
      view.scrollTo({ top: view.scrollHeight, behavior: "instant" }),
    );
  await expect(viewer(page).getByText("Dokument wird geladen")).toHaveCount(0);
});

test("abgelaufener Link lädt still neu, ohne Verbindung hilft Wiederholen", async ({
  page,
  user,
  notebookId,
}) => {
  await addPdf(user.id, notebookId, fixture("gut.pdf"), {
    name: "gut",
    pages: 1,
  });
  await page.goto(`/notebooks/${notebookId}`);
  let answers: ("expired" | "offline")[] = ["offline"];
  await page.route("**/storage/v1/object/sign/**", (route) => {
    const answer = answers.shift();
    if (answer === "expired")
      return route.fulfill({ status: 400, json: { error: "InvalidJWT" } });
    return answer ? route.abort() : route.continue();
  });
  await page.getByRole("button", { name: /^gut PDF/ }).click();
  await expect(viewer(page).getByRole("alert")).toContainText(
    "Die Datei ließ sich nicht öffnen",
  );
  answers = ["expired"];
  await viewer(page).getByRole("button", { name: "Erneut versuchen" }).click();
  await expect(pageOf(page, 1).locator("canvas")).toBeVisible();
  await expect(viewer(page).getByRole("alert")).toHaveCount(0);
  expect(answers).toEqual([]);
});

test("in einem anderen Tab entfernt: Die App sagt es", async ({
  page,
  user,
  notebookId,
}) => {
  await addPdf(user.id, notebookId, fixture("gut.pdf"), {
    name: "gut",
    pages: 1,
  });
  await page.goto(`/notebooks/${notebookId}`);
  await page.route("**/api/sources/*/file", (route) =>
    route.fulfill({ status: 404, json: { error: "not_found" } }),
  );
  await page.getByRole("button", { name: /^gut PDF/ }).click();
  await expect(viewer(page).getByRole("alert")).toContainText(
    "Diese Datei gibt es nicht mehr",
  );
});

/** Setzt Objekte zu einem PDF zusammen. Objekt 1 ist der Katalog. */
function pdfOf(objects: string[]) {
  const body = objects
    .map((object, index) => `${index + 1} 0 obj\n${object}\nendobj\n`)
    .join("");
  return `%PDF-1.7\n${body}trailer\n<</Root 1 0 R>>\n%%EOF`;
}
const content = (text: string) =>
  `<</Length ${text.length}>>\nstream\n${text}\nendstream`;

/** Eine Seite mit Skript beim Öffnen, einem Link und einem Formularfeld. */
const MALICIOUS = pdfOf([
  "<</Type/Catalog/Pages 2 0 R/OpenAction 6 0 R/AcroForm<</Fields[8 0 R]>>>>",
  "<</Type/Pages/Kids[3 0 R]/Count 1>>",
  "<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F 5 0 R>>>>/Annots[7 0 R 8 0 R]/AA<</O 6 0 R>>>>",
  content(
    "BT /F 24 Tf 60 700 Td (Harmloser Text mit https://example.com) Tj ET",
  ),
  "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>",
  "<</S/JavaScript/JS(app.alert\\('PDF'\\); this.submitForm\\('https://example.com/form'\\);)>>",
  "<</Type/Annot/Subtype/Link/Rect[0 0 595 842]/A<</S/URI/URI(https://example.com/klick)>>>>",
  "<</Type/Annot/Subtype/Widget/FT/Tx/T(passwort)/Rect[60 500 300 540]/AA<</F 6 0 R>>>>",
]);

/** Japanisch ohne eingebettete Schrift. Erst die CMap `UniJIS-UCS2-H` macht daraus Text. */
const JAPANESE = pdfOf([
  "<</Type/Catalog/Pages 2 0 R>>",
  "<</Type/Pages/Kids[3 0 R]/Count 1>>",
  "<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F 5 0 R>>>>>>",
  content(`BT /F 24 Tf 60 700 Td <${"65E5".repeat(12)}> Tj ET`),
  "<</Type/Font/Subtype/Type0/BaseFont/HeiseiMin-W3/Encoding/UniJIS-UCS2-H/DescendantFonts[6 0 R]>>",
  "<</Type/Font/Subtype/CIDFontType0/BaseFont/HeiseiMin-W3/CIDSystemInfo<</Registry(Adobe)/Ordering(Japan1)/Supplement 2>>>>",
]);

/** Seite 1 besteht aus sehr vielen Linien, Seite 2 aus einem Wort. */
const SLOW_FIRST_PAGE = pdfOf([
  "<</Type/Catalog/Pages 2 0 R>>",
  "<</Type/Pages/Kids[3 0 R 6 0 R]/Count 2>>",
  "<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<<>>>>",
  content("0 0 m 595 842 l S\n".repeat(400_000)),
  "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>",
  "<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 7 0 R/Resources<</Font<</F 5 0 R>>>>>>",
  content("BT /F 24 Tf 60 700 Td (Schnell) Tj ET"),
]);

test("lädt nach, was ein PDF an Tabellen und Schriften braucht", async ({
  page,
  user,
  notebookId,
}, info) => {
  const path = info.outputPath("japanisch.pdf");
  await writeFile(path, JAPANESE);
  await addPdf(user.id, notebookId, path, { name: "japanisch", pages: 1 });
  await page.goto(`/notebooks/${notebookId}`);
  const table = page.waitForResponse(/\/_next\/static\/.*\.bcmap$/);
  await page.getByRole("button", { name: /^japanisch PDF/ }).click();
  expect((await table).status()).toBe(200);
  await expect(pageOf(page, 1)).toContainText("日".repeat(12));
});

test("bei weniger Bewegung springt die Ansicht, und das Grün ist gleich da", async ({
  page,
  user,
  notebookId,
}) => {
  const bdsg = await addPdf(user.id, notebookId, retrieval("bdsg"), LAW);
  await addAnswer(
    user.id,
    notebookId,
    "Sitz?",
    realAnswer("bdsg-dienstsitz", { bdsg }),
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/notebooks/${notebookId}`);
  await cite(page, "Sitz?").click();
  await expect(mark(page)).toHaveCSS("animation-name", "none");
  await expect(viewer(page).getByRole("region", { name: LAW.name })).toHaveCSS(
    "scroll-behavior",
    "auto",
  );
});

test("Skripte, Links und Formulare in einem PDF tun nichts", async ({
  page,
  user,
  notebookId,
}, info) => {
  const path = info.outputPath("skript.pdf");
  await writeFile(path, MALICIOUS);
  await addPdf(user.id, notebookId, path, { name: "skript", pages: 1 });
  const alarms: string[] = [];
  page.on("dialog", (dialog) => {
    alarms.push(dialog.message());
    void dialog.dismiss();
  });
  page.on("request", (request) => {
    if (request.url().includes("example.com")) alarms.push(request.url());
  });
  await page.goto(`/notebooks/${notebookId}`);
  const address = page.url();
  await page.getByRole("button", { name: /^skript PDF/ }).click();
  await expect(pageOf(page, 1)).toContainText("Harmloser Text");
  await expect(pageOf(page, 1).locator("canvas")).toBeVisible();
  await pageOf(page, 1).click();
  await expect(
    viewer(page).locator("a, input, textarea, form, iframe, script"),
  ).toHaveCount(0);
  expect(page.url()).toBe(address);
  expect(page.context().pages()).toHaveLength(1);
  expect(alarms).toEqual([]);
});

test("ein riesiges Bild lässt der Viewer weg, der Text bleibt lesbar", async ({
  page,
  user,
  notebookId,
}) => {
  await addPdf(user.id, notebookId, fixture("bildbombe.pdf"), {
    name: "bildbombe",
    pages: 1,
  });
  await page.goto(`/notebooks/${notebookId}`);
  await page.getByRole("button", { name: /^bildbombe PDF/ }).click();
  await expect(pageOf(page, 1)).toContainText("Dieses PDF hat eine Textebene");
  const canvas = pageOf(page, 1).locator("canvas");
  await expect(canvas).toBeVisible();
  // Dort läge das schwarze Bild.
  const pixel = await canvas.evaluate((element: HTMLCanvasElement) => [
    ...element
      .getContext("2d")!
      .getImageData(element.width / 2, element.height * 0.75, 1, 1).data,
  ]);
  expect(pixel).toEqual([255, 255, 255, 255]);
});

test("ein Bild mit riesiger Maske zeichnet der Viewer", async ({
  page,
  user,
  notebookId,
}) => {
  await addPdf(user.id, notebookId, fixture("maskenbombe.pdf"), {
    name: "maskenbombe",
    pages: 1,
  });
  await page.goto(`/notebooks/${notebookId}`);
  await page.getByRole("button", { name: /^maskenbombe PDF/ }).click();
  await expect(pageOf(page, 1)).toContainText("Dieses PDF hat eine Textebene");
  const canvas = pageOf(page, 1).locator("canvas");
  // Das schwarze Bild, durch die Maske ganz deckend.
  await expect
    .poll(() =>
      canvas.evaluate((element: HTMLCanvasElement) => [
        ...element
          .getContext("2d")!
          .getImageData(element.width / 2, element.height * 0.75, 1, 1).data,
      ]),
    )
    .toEqual([0, 0, 0, 255]);
});

test("Schließen beendet auch eine Datei, die sich nicht zeichnen lässt", async ({
  page,
  user,
  notebookId,
}) => {
  await addPdf(user.id, notebookId, fixture("verschachtelt.pdf"), {
    name: "verschachtelt",
    pages: 1,
  });
  await page.goto(`/notebooks/${notebookId}`);
  await page.getByRole("button", { name: /^verschachtelt PDF/ }).click();
  await expect(pageOf(page, 1)).toBeAttached();
  // Lange genug, dass pdf.js mitten in der Arbeit steckt.
  await page.waitForTimeout(500);
  expect(page.workers()).toHaveLength(1);
  await page.keyboard.press("Escape");
  await expect(viewer(page)).toBeHidden();
  await expect.poll(() => page.workers().length).toBe(0);
});

test("schnell hin und her: Zu sehen ist nur die zuletzt gewählte Stelle", async ({
  page,
  user,
  notebookId,
}) => {
  const [bdsg, ragas] = await Promise.all([
    addPdf(user.id, notebookId, retrieval("bdsg"), LAW),
    addPdf(user.id, notebookId, retrieval("ragas"), PAPER),
  ]);
  for (const [question, id] of [
    ["Kamera?", "bdsg-kamera"],
    ["Sitz?", "bdsg-dienstsitz"],
    ["Tabelle?", "folge-gptscore"],
  ] as const)
    await addAnswer(
      user.id,
      notebookId,
      question,
      realAnswer(id, { bdsg, ragas }),
    );
  // Das Gesetz lädt langsam. Es darf danach nicht über das Paper kommen.
  await page.route("**/storage/v1/object/sign/**", async (route) => {
    if (route.request().url().includes(bdsg))
      await new Promise((resolve) => setTimeout(resolve, 700));
    await route.continue().catch(() => {});
  });
  await page.goto(`/notebooks/${notebookId}`);
  await cite(page, "Kamera?").click();
  await cite(page, "Tabelle?").click();
  await expect.poll(() => covered(page)).toContain("GPT Score");
  await page.waitForTimeout(1_000);
  await expect(viewer(page)).toContainText("Seite 5 von 8");

  for (const question of ["Kamera?", "Sitz?", "Kamera?", "Sitz?"])
    await cite(page, question).click();
  await expect.poll(() => covered(page)).toContain("Der Dienstsitz ist Bonn.");
  await expect(mark(page)).toHaveCount(1);
  await expect(mark(page)).toBeInViewport();
  await expect(viewer(page)).toContainText("Seite 9 von 46");
});

test("300 Seiten: gezeichnet wird nur, was in der Nähe ist", async ({
  page,
  user,
  notebookId,
}) => {
  const id = await addPdf(user.id, notebookId, fixture("301-seiten.pdf"), {
    name: "lang",
    pages: 301,
  });
  await addAnswer(user.id, notebookId, "Wo?", {
    text: "Hinten.",
    citations: [invented(id, 250)],
  });
  await page.goto(`/notebooks/${notebookId}`);
  await cite(page, "Wo?").click();
  await expect(pageOf(page, 250).locator("canvas")).toBeInViewport();
  const canvases = viewer(page).locator("canvas");
  expect(await canvases.count()).toBeLessThanOrEqual(5);

  const scroller = viewer(page).getByRole("region", { name: "lang" });
  const height = () => scroller.evaluate((view) => view.scrollHeight);
  const before = await height();
  for (const share of [0.9, 0.7, 0.5, 0.3, 0.1])
    await scroller.evaluate(
      (view, top) => view.scrollTo({ top, behavior: "instant" }),
      before * share,
    );
  await expect(pageOf(page, 31).locator("canvas")).toBeInViewport();
  await expect(pageOf(page, 250).locator("canvas")).toHaveCount(0);
  expect(await canvases.count()).toBeLessThanOrEqual(5);
  // Nichts ist gesprungen: Jede Seite hatte ihren Platz von Anfang an.
  expect(await height()).toBe(before);
});

test(
  "auf dem Handy: füllt den Bildschirm und führt an dieselbe Stelle zurück",
  { tag: "@handy" },
  async ({ page, user, notebookId }) => {
    const bdsg = await addPdf(user.id, notebookId, retrieval("bdsg"), LAW);
    for (const id of ["bdsg-kamera", "bdsg-diebstahl", "bdsg-dienstsitz"])
      await addAnswer(user.id, notebookId, id, realAnswer(id, { bdsg }));
    await page.goto(`/notebooks/${notebookId}`);
    const log = page.getByRole("log", { name: "Verlauf" });
    await cite(page, "bdsg-kamera").scrollIntoViewIfNeeded();
    const before = await log.evaluate((view) => view.scrollTop);
    await cite(page, "bdsg-kamera").click();
    await expect(log).toBeHidden();
    await expect(mark(page).first()).toBeInViewport();
    const box = await viewer(page).boundingBox();
    expect(box!.width).toBeGreaterThan(350);
    expect(box!.height).toBeGreaterThan(640);
    const overflow = await page.evaluate(() =>
      [
        document.documentElement,
        ...document.querySelectorAll("section, [role=region]"),
      ].map((part) => part.scrollWidth - part.clientWidth),
    );
    expect(Math.max(...overflow)).toBe(0);

    await page.getByRole("button", { name: "Zurück zum Chat" }).click();
    await expect(cite(page, "bdsg-kamera")).toBeInViewport();
    await expect(cite(page, "bdsg-kamera")).toBeFocused();
    expect(await log.evaluate((view) => view.scrollTop)).toBe(before);
  },
);
