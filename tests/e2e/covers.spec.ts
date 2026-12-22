import { randomUUID } from "node:crypto";
import { expect as baseExpect, type Page } from "@playwright/test";
import { addPdf } from "./document-setup";
import { admin, createNotebook, fixture, test } from "./notebook";

/** Verarbeiten, zeichnen und speichern dauern zusammen ein paar Sekunden. */
const expect = baseExpect.configure({ timeout: 15_000 });

const tile = (page: Page) => page.getByRole("main").getByRole("listitem");
const image = (page: Page) => tile(page).locator("img");
const imageWidth = (page: Page) =>
  image(page).evaluate((element: HTMLImageElement) => element.naturalWidth);

function count(page: Page, method: string, path: RegExp) {
  const seen: string[] = [];
  page.on("request", (request) => {
    if (request.method() === method && path.test(request.url()))
      seen.push(request.url());
  });
  return seen;
}

test("nach dem Hochladen zeigt die Übersicht die erste Seite, mit der Datei verschwindet sie", async ({
  page,
  notebookId,
}) => {
  const downloads = count(page, "GET", /\/api\/sources\/[\w-]+\/file$/);
  await page.goto(`/notebooks/${notebookId}`);
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === "PUT" &&
      response.url().endsWith("/cover"),
  );
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  await (await chooser).setFiles(fixture("gut.pdf"));
  expect((await saved).status()).toBe(204);
  // Der Browser hat die Datei noch und lädt sie nicht wieder herunter.
  expect(downloads).toEqual([]);

  await page.goto("/");
  await expect(image(page)).toBeVisible();
  expect(await imageWidth(page)).toBe(480);

  const path = await image(page).getAttribute("src");
  expect((await page.request.get(path!)).headers()["content-type"]).toBe(
    "image/jpeg",
  );
  await page.request.delete(path!.replace("/cover", ""));
  expect((await page.request.get(path!)).status()).toBe(404);
});

test("eine Datei von früher bekommt ihr Bild beim ersten Besuch der Übersicht", async ({
  page,
  user,
  notebookId,
}) => {
  await addPdf(user.id, notebookId, fixture("gut.pdf"), {
    name: "Mietvertrag",
    pages: 1,
  });
  const drawn = count(page, "PUT", /\/cover$/);
  await page.goto("/");
  await expect(image(page)).toBeVisible();
  expect(await imageWidth(page)).toBe(480);
  await page.reload();
  await expect(image(page)).toBeVisible();
  expect(drawn).toHaveLength(1);
});

test("lässt sich die Seite nicht zeichnen, bleibt das Datei-Icon und alles andere geht", async ({
  page,
  user,
  notebookId,
}) => {
  await addPdf(user.id, notebookId, fixture("verschachtelt.pdf"), {
    name: "Endlos",
    pages: 1,
  });
  const gaveUp = page.waitForEvent("console", {
    predicate: (message) => message.text().includes("Deckblatt"),
    timeout: 20_000,
  });
  await page.goto("/");
  await expect(tile(page).locator("svg text")).toHaveText("PDF");
  // Auch während es noch versucht wird, ist die Seite bedienbar.
  await page.getByRole("button", { name: "Optionen für Verträge" }).click();
  await expect(page.getByRole("menuitem", { name: "Löschen" })).toBeVisible();
  await page.keyboard.press("Escape");
  await gaveUp;
  await expect(image(page)).toHaveCount(0);
  await tile(page).getByRole("link", { name: "Verträge" }).click();
  await page.waitForURL(`/notebooks/${notebookId}`);
});

test("ein fremdes Deckblatt lässt sich weder ansehen noch anlegen", async ({
  page,
  notebookId,
  playwright,
  baseURL,
}) => {
  void notebookId;
  const stranger = await admin.auth.admin.createUser({
    email: `${randomUUID()}@example.com`,
    email_confirm: true,
  });
  const strangerId = stranger.data.user!.id;
  const theirs = await createNotebook(strangerId, "Geheim");
  const source = await addPdf(strangerId, theirs, fixture("gut.pdf"), {
    name: "Geheim",
    pages: 1,
  });
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
  await admin
    .from("covers")
    .insert({ source_id: source, image: `\\x${jpeg.toString("hex")}` })
    .throwOnError();

  const guest = await playwright.request.newContext({ baseURL });
  for (const id of [source, randomUUID(), "x'"]) {
    const path = `/api/sources/${id}/cover`;
    const data = { data: jpeg, headers: { "content-type": "image/jpeg" } };
    expect((await page.request.get(path)).status()).toBe(404);
    expect((await page.request.post(path)).status()).toBe(404);
    expect((await page.request.put(path, data)).status()).toBe(404);
    expect((await guest.get(path)).status()).toBe(401);
  }
  await guest.dispose();
  const { data } = await admin
    .from("sources")
    .select("storage_path")
    .eq("id", source)
    .single()
    .throwOnError();
  await admin.storage.from("sources").remove([data.storage_path]);
  await admin.auth.admin.deleteUser(strangerId);
});

test("beim Laden springt nichts: Das Skeleton liegt genau dort, wo die Kacheln erscheinen", async ({
  page,
  user,
  browser,
  baseURL,
}) => {
  for (const title of ["Eins", "Zwei", "Drei"])
    await createNotebook(user.id, title);
  // Ohne JavaScript bleibt die Seite beim Skeleton stehen.
  const waiting = await browser.newPage({
    baseURL,
    javaScriptEnabled: false,
    // Sonst misst der Test es mitten im Einblenden.
    reducedMotion: "reduce",
    storageState: await page.context().storageState(),
  });
  for (const size of [
    { width: 1280, height: 720 },
    { width: 375, height: 667 },
  ]) {
    await page.setViewportSize(size);
    await waiting.setViewportSize(size);
    await Promise.all([page.goto("/"), waiting.goto("/")]);
    await expect(tile(page)).toHaveCount(3);
    const boxes = (
      all: Awaited<ReturnType<ReturnType<Page["locator"]>["all"]>>,
    ) => Promise.all(all.map((element) => element.boundingBox()));
    expect(
      await boxes(
        await waiting
          .getByRole("status")
          .filter({ hasText: "Notebooks werden geladen" })
          .locator("> div > div")
          .all(),
      ),
    ).toEqual(await boxes(await tile(page).all()));
  }
  await waiting.close();
});
