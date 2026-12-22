import { writeFile } from "node:fs/promises";
import { expect as baseExpect } from "@playwright/test";
import { addPdf } from "./document-setup";
import { admin, addReadySource, test, type Page } from "./notebook";

const UNNAMED = "Unbenanntes Notebook";

/** Das Beispielmodell braucht bis zu drei Sekunden, und der Browser fragt nur alle zwei nach. */
const expect = baseExpect.configure({ timeout: 15_000 });

/** Ein PDF mit diesen Zeilen. Die erste nimmt das Beispielmodell als Titel, „langsam“ dauert drei Sekunden. */
function pdf(name: string, ...lines: string[]) {
  const text = [
    ...lines,
    "Genug Text, damit die Datei als lesbar gilt. ".repeat(3),
  ]
    .map((line) => `(${line}) Tj 0 -20 Td`)
    .join(" ");
  const content = `BT /F 12 Tf 40 760 Td ${text} ET`;
  const body = [
    "<</Type/Catalog/Pages 2 0 R>>",
    "<</Type/Pages/Kids[3 0 R]/Count 1>>",
    "<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F 5 0 R>>>>>>",
    `<</Length ${content.length}>>\nstream\n${content}\nendstream`,
    "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>",
  ]
    .map((object, index) => `${index + 1} 0 obj\n${object}\nendobj\n`)
    .join("");
  return {
    name: `${name}.pdf`,
    mimeType: "application/pdf",
    buffer: Buffer.from(
      `%PDF-1.7\n${body}trailer\n<</Root 1 0 R>>\n%%EOF`,
      "latin1",
    ),
  };
}

const overview = (page: Page) =>
  page.getByRole("region", { name: "Überblick" });
const loading = (page: Page) => page.getByText("Überblick entsteht");
const title = (page: Page) => page.getByRole("heading", { level: 1 });
const upload = (page: Page, file: ReturnType<typeof pdf>) =>
  page.locator('input[type="file"]').setInputFiles(file);

async function createUnnamed(page: Page) {
  await page.getByRole("button", { name: "Neues Notebook" }).click();
  await page.waitForURL(/\/notebooks\/[\w-]+$/);
  await expect(title(page)).toHaveText(UNNAMED);
}

async function ask(page: Page, question: string) {
  const field = page.getByRole("textbox", { name: "Frage" });
  await field.fill(question);
  await field.press("Enter");
  return page.getByRole("log").getByRole("article").last();
}

test("Überblick und Titel kommen von selbst, spätere Dateien ändern nur den Überblick", async ({
  page,
  user,
}) => {
  void user;
  await createUnnamed(page);
  await upload(page, pdf("vertrag", "Mietvertrag Seeblick", "langsam"));
  await expect(loading(page)).toBeAttached();
  const before = await overview(page).boundingBox();
  // Fragen geht, sobald die Datei bereit ist. Der Überblick darf noch laden.
  const file = page
    .getByRole("tabpanel", { name: "Dateien" })
    .getByRole("listitem");
  await expect(file).toContainText("PDF, 1 Seite");
  await expect(loading(page)).toBeAttached();

  await expect(overview(page)).toContainText(
    "Es geht um „Mietvertrag Seeblick“",
  );
  expect((await overview(page).boundingBox())?.y).toBe(before?.y);
  await expect(title(page)).toHaveText("Mietvertrag Seeblick");

  await expect(await ask(page, "Welche Dateien gibt es?")).toContainText(
    "vertrag.pdf: Es geht um „Mietvertrag Seeblick“",
  );
  await upload(page, pdf("ordnung", "Hausordnung"));
  await expect(overview(page).getByRole("listitem")).toHaveText([
    "vertragAlles zu „Mietvertrag Seeblick“",
    "ordnungAlles zu „Hausordnung“",
  ]);
  await expect(title(page)).toHaveText("Mietvertrag Seeblick");
  const both = await ask(page, "Welche Dateien gibt es jetzt?");
  await expect(both).toContainText("vertrag.pdf");
  await expect(both).toContainText("ordnung.pdf: Es geht um „Hausordnung“");

  await file.filter({ hasText: "vertrag" }).hover();
  await page.getByRole("button", { name: "vertrag entfernen" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Datei entfernen" })
    .click();
  await expect(overview(page)).toHaveText(/^Es geht um „Hausordnung“/);
  const one = await ask(page, "Welche Dateien sind noch da?");
  await expect(one).toContainText("ordnung.pdf");
  await expect(one).not.toContainText("vertrag.pdf");

  // Die Übersicht kennt den Titel, ohne neu zu laden.
  await page.goBack();
  await expect(page.getByRole("main").getByRole("listitem")).toContainText(
    "Mietvertrag Seeblick",
  );
});

test("wer vorher zurückgeht, sieht den Titel in der Übersicht erscheinen", async ({
  page,
  user,
}) => {
  void user;
  await createUnnamed(page);
  await upload(page, pdf("vertrag", "Mietvertrag Seeblick", "langsam"));
  await expect(loading(page)).toBeAttached();
  await expect(
    page.getByRole("tabpanel", { name: "Dateien" }).getByRole("listitem"),
  ).toContainText("PDF, 1 Seite");
  await page.goBack();
  const row = page.getByRole("main").getByRole("listitem");
  await expect(row).toContainText(UNNAMED);
  await expect(row).toContainText("Mietvertrag Seeblick");
});

test("mehrere auf einmal: Der Titel kommt von der ersten Datei, nicht von der schnellsten", async ({
  page,
  user,
}) => {
  await createUnnamed(page);
  await page
    .locator('input[type="file"]')
    .setInputFiles([
      pdf("vertrag", "Mietvertrag", "langsam"),
      pdf("ordnung", "Hausordnung"),
      pdf("kaputt", "Protokoll", "unlesbar"),
    ]);
  await expect(overview(page).getByRole("listitem")).toHaveCount(3);
  await expect(loading(page)).toHaveCount(0);
  // Welche die erste ist, entscheidet der Server beim Anlegen.
  const { data } = await admin
    .from("sources")
    .select("filename")
    .eq("user_id", user.id)
    .order("created_at")
    .order("id")
    .limit(1)
    .single()
    .throwOnError();
  const expected = {
    "vertrag.pdf": "Mietvertrag",
    "ordnung.pdf": "Hausordnung",
    "kaputt.pdf": UNNAMED,
  }[data.filename as string]!;
  await expect(title(page)).toHaveText(expected);
});

test("scheitert die Zusammenfassung, geht alles andere weiter", async ({
  page,
  user,
}) => {
  void user;
  await createUnnamed(page);
  await upload(page, pdf("vertrag", "Mietvertrag", "unlesbar"));
  await expect(page.getByText("Was möchtest du wissen?")).toBeVisible();
  await expect(overview(page)).toHaveCount(0);
  await expect(title(page)).toHaveText(UNNAMED);
  await expect(await ask(page, "Kann ich etwas zurückgeben?")).toContainText(
    "höchstens 14 Tage",
  );
  await page.reload();
  await expect(title(page)).toHaveText(UNNAMED);
});

test("ein eigener Name bleibt, auch wenn der automatische dazwischenkommt", async ({
  page,
  user,
}) => {
  void user;
  const field = page.getByRole("textbox", { name: "Titel" });
  await createUnnamed(page);
  await upload(page, pdf("vertrag", "Mietvertrag", "langsam"));
  await expect(loading(page)).toBeAttached();
  await title(page).getByRole("button").click();
  await field.fill("Meine Wohnung");
  await field.press("Enter");
  await expect(overview(page)).toContainText("Es geht um „Mietvertrag“");
  await page.reload();
  await expect(title(page)).toHaveText("Meine Wohnung");

  // Wer das Feld nur geöffnet hat, setzt damit nicht den alten Namen zurück.
  await page.goto("/");
  await createUnnamed(page);
  await upload(page, pdf("vertrag", "Mietvertrag", "langsam"));
  await expect(loading(page)).toBeAttached();
  await title(page).getByRole("button").click();
  await expect(overview(page)).toContainText("Es geht um „Mietvertrag“");
  await field.press("Enter");
  await expect(title(page)).toHaveText("Mietvertrag");
  await page.reload();
  await expect(title(page)).toHaveText("Mietvertrag");
});

test("Dateien von früher bekommen ihren Überblick beim Öffnen, eine nach der anderen", async ({
  page,
  user,
  notebookId,
}, testInfo) => {
  for (const name of ["Mietvertrag", "Hausordnung"]) {
    const path = testInfo.outputPath(`${name}.pdf`);
    await writeFile(path, pdf(name, name).buffer);
    await addPdf(user.id, notebookId, path, { name, pages: 1 });
  }
  await page.goto(`/notebooks/${notebookId}`);
  await expect(overview(page).getByRole("listitem")).toHaveText([
    "MietvertragAlles zu „Mietvertrag“",
    "HausordnungAlles zu „Hausordnung“",
  ]);
  await expect(title(page)).toHaveText("Verträge");
});

test("solange die erste Datei noch importiert wird, steht ihr Überblick schon da", async ({
  page,
  user,
  notebookId,
}) => {
  const add = async (status: string, name: string) => {
    const id = await addReadySource(user.id, notebookId, `${name}.pdf`);
    await admin
      .from("sources")
      .update({ status, processing_started_at: new Date().toISOString() })
      .eq("id", id)
      .throwOnError();
    await admin
      .from("summaries")
      .insert({
        source_id: id,
        status: "ready",
        content: `Alles über ${name}.`,
        topic: name,
      })
      .throwOnError();
  };
  await add("processing", "Handbuch");
  await page.goto(`/notebooks/${notebookId}`);
  await expect(overview(page)).toHaveText("Alles über Handbuch.");

  // Kann man fragen, zählt nur noch, was auch die KI kennt.
  await add("ready", "Mietvertrag");
  await page.reload();
  await expect(overview(page)).toHaveText("Alles über Mietvertrag.");
});

test("nur für eigene Dateien: Eine fremde sieht aus wie eine, die es nicht gibt", async ({
  page,
  user,
  notebookId,
}) => {
  const stranger = await admin.auth.admin.createUser({
    email: `${crypto.randomUUID()}@example.com`,
    email_confirm: true,
  });
  const strangerId = stranger.data.user!.id;
  const { data } = await admin
    .from("notebooks")
    .insert({ user_id: strangerId, title: "Geheim" })
    .select("id")
    .single()
    .throwOnError();
  const foreign = await addReadySource(strangerId, data.id);
  const own = await addReadySource(user.id, notebookId);
  const status = async (id: string) =>
    (await page.request.post(`/api/sources/${id}/summary`)).status();
  expect(await status(foreign)).toBe(404);
  expect(await status(crypto.randomUUID())).toBe(404);
  expect(await status(own)).toBe(202);
  const { data: started } = await admin
    .from("summaries")
    .select("source_id")
    .in("source_id", [foreign, own])
    .throwOnError();
  expect(started).toEqual([{ source_id: own }]);
  await admin.auth.admin.deleteUser(strangerId);
});

test(
  "am Handy: Text aus der Datei bleibt Text und läuft nicht über",
  { tag: "@handy" },
  async ({ page, user, notebookId }) => {
    const ids = [
      await addReadySource(user.id, notebookId, `${"lang".repeat(40)}.pdf`),
      await addReadySource(user.id, notebookId),
    ];
    const content = `<img src=x onerror=alert(1)> **fett** ${"x".repeat(150)}`;
    await admin
      .from("summaries")
      .insert(
        ids.map((source_id) => ({
          source_id,
          status: "ready",
          content,
          topic: content,
        })),
      )
      .throwOnError();
    await page.goto(`/notebooks/${notebookId}`);
    await page.getByRole("tab", { name: "Chat" }).click();
    await expect(overview(page).getByRole("listitem")).toHaveCount(2);
    await expect(overview(page)).toContainText("<img src=x onerror=alert(1)>");
    await expect(overview(page).locator("img, strong")).toHaveCount(0);
    const { scroll, client } = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(scroll).toBe(client);
    const box = (await overview(page).boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(375);
  },
);
