import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { admin, createNotebook, fixture, test } from "./notebook";

const row = (page: Page, title: string) =>
  page.getByRole("listitem").filter({ hasText: title });

async function choose(page: Page, title: string, item: string) {
  await page.getByRole("button", { name: `Optionen für ${title}` }).click();
  await page.getByRole("menuitem", { name: item }).click();
}

async function find(id: string) {
  const { data } = await admin
    .from("notebooks")
    .select("title, user_id")
    .eq("id", id)
    .maybeSingle()
    .throwOnError();
  return data;
}

/** Ein bereites Dokument ohne Umweg über den Upload. */
async function addSource(notebookId: string, userId: string) {
  const { data } = await admin
    .from("sources")
    .insert({
      notebook_id: notebookId,
      user_id: userId,
      filename: "bericht.pdf",
      size_bytes: 1000,
    })
    .select("storage_path")
    .single()
    .throwOnError();
  return data.storage_path as string;
}

/** Ändert, was der Browser an die Server Actions schickt. */
const tamper = (page: Page, from: string, to: string) =>
  page.route("**/*", (route) => {
    const body = route.request().postData();
    return route.request().headers()["next-action"] && body
      ? route.continue({ postData: body.replace(from, to) })
      : route.fallback();
  });

test("anlegen öffnet das Notebook, auch bei Doppelklick nur eines", async ({
  page,
  user,
}) => {
  await expect(page.getByText("Leg dein erstes Notebook an")).toBeVisible();
  await page.getByRole("button", { name: "Neues Notebook" }).dblclick();
  await page.waitForURL(/\/notebooks\/[\w-]+$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Unbenanntes Notebook" }),
  ).toBeVisible();

  // „Zurück“ zeigt die Liste mit dem neuen Notebook, nicht die von vorher.
  await page.goBack();
  await expect(row(page, "Unbenanntes Notebook")).toContainText("0 Dateien");
  // Der Wechsel zum Notebook ist kein Fehler, auch wenn die Action dabei ablehnt.
  await expect(page.getByText("konnte nicht angelegt werden")).toBeHidden();
  expect(new URL(page.url()).pathname).toBe("/");
  const { count } = await admin
    .from("notebooks")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .throwOnError();
  expect(count).toBe(1);
});

test("die Übersicht zeigt nur eigene Notebooks, das zuletzt benutzte zuerst und mit seiner letzten Frage", async ({
  page,
  user,
}) => {
  const stranger = await admin.auth.admin.createUser({
    email: `${randomUUID()}@example.com`,
    email_confirm: true,
  });
  await createNotebook(stranger.data.user!.id, "Geheim");
  const first = await createNotebook(user.id, "Älter");
  const second = await createNotebook(user.id, "Neuer");
  await page.goto("/");
  const titles = page.getByRole("listitem").getByRole("link");
  await expect(titles).toHaveText(["Neuer", "Älter"]);

  await addSource(first, user.id);
  await page.reload();
  await expect(titles).toHaveText(["Älter", "Neuer"]);
  await expect(row(page, "Älter")).toContainText("1 Datei");
  await expect(row(page, "Älter")).toContainText("Heute");

  // Auch eine Frage zählt. Ein anderes Notebook zeigt seine nicht.
  for (const [notebook, content] of [
    [first, "Wo steht das?"],
    [second, "Wie lange gilt der Vertrag?"],
  ])
    await admin
      .from("messages")
      .insert({
        notebook_id: notebook,
        user_id: user.id,
        role: "user",
        content,
      })
      .throwOnError();
  await page.reload();
  await expect(titles).toHaveText(["Neuer", "Älter"]);
  await expect(row(page, "Neuer")).toContainText("Wie lange gilt der Vertrag?");
  await expect(page.getByText("Wo steht das?")).toBeHidden();
  await admin.auth.admin.deleteUser(stranger.data.user!.id);
});

test("umbenennen in der Liste: Enter und Verlassen speichern, Escape nicht", async ({
  page,
  notebookId,
}) => {
  await page.goto("/");
  const field = page.getByRole("textbox", { name: "Titel" });

  await choose(page, "Verträge", "Umbenennen");
  await expect(field).toBeFocused();
  await field.fill("Verworfen");
  await field.press("Escape");
  await expect(field).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Optionen für Verträge" }),
  ).toBeFocused();

  await choose(page, "Verträge", "Umbenennen");
  await field.fill("Miete");
  await field.press("Enter");
  await expect(row(page, "Miete")).toBeVisible();
  await expect(field).toBeHidden();

  await choose(page, "Miete", "Umbenennen");
  await field.fill("<b>Strom</b>");
  await page.getByRole("heading", { level: 1 }).click();
  await expect(row(page, "<b>Strom</b>")).toBeVisible();

  await page.reload();
  await expect(row(page, "<b>Strom</b>")).toBeVisible();
  expect((await find(notebookId))?.title).toBe("<b>Strom</b>");
});

test("Escape speichert auch nicht über das Verlassen des Felds", async ({
  page,
  notebookId,
}) => {
  let calls = 0;
  page.on("request", (request) => {
    if (request.headers()["next-action"]) calls++;
  });
  await page.goto(`/notebooks/${notebookId}`);
  await page.getByRole("button", { name: "Verträge", exact: true }).click();
  await page.getByRole("textbox", { name: "Titel" }).fill("Verworfen");
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("heading", { level: 1, name: "Verträge" }),
  ).toBeVisible();
  await page.getByText("Füge deine erste Datei hinzu").click();
  await page.reload();
  await expect(
    page.getByRole("heading", { level: 1, name: "Verträge" }),
  ).toBeVisible();
  expect(calls).toBe(0);
});

test("im Notebook umbenennen, mit Meldung bei ungültigem Titel", async ({
  page,
  notebookId,
}) => {
  await page.goto(`/notebooks/${notebookId}`);
  await page.getByRole("button", { name: "Verträge", exact: true }).click();
  const field = page.getByRole("textbox", { name: "Titel" });

  await field.fill("   ");
  await field.press("Enter");
  await expect(page.getByText("Gib einen Titel ein.")).toBeVisible();
  await field.fill("x".repeat(121));
  await field.press("Enter");
  await expect(page.getByText(/höchstens 120 Zeichen/)).toBeVisible();
  await expect(field).toHaveAttribute("aria-invalid", "true");

  await field.fill("x".repeat(120));
  await field.press("Enter");
  const title = page.getByRole("heading", { level: 1, name: "x".repeat(120) });
  await expect(title).toBeVisible();
  await page.reload();
  await expect(title).toBeVisible();
});

test("löschen entfernt Dateien und Notebook, der alte Link führt ins Leere", async ({
  page,
  user,
  notebookId,
}) => {
  const url = `/notebooks/${notebookId}`;
  await page.goto(url);
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Datei hinzufügen" }).click();
  await (await chooser).setFiles(fixture("gut.pdf"));
  await expect(page.getByText("PDF, 1 Seite").first()).toBeVisible();
  const files = () =>
    admin.storage.from("sources").list(`${user.id}/${notebookId}`);
  expect((await files()).data).toHaveLength(1);

  await choose(page, "Verträge", "Löschen");
  const dialog = page.getByRole("alertdialog", { name: "„Verträge“ löschen?" });
  await expect(dialog).toContainText("1 Datei");
  await dialog.getByRole("button", { name: "Abbrechen" }).click();
  await expect(dialog).toBeHidden();
  expect(await find(notebookId)).not.toBeNull();

  await choose(page, "Verträge", "Löschen");
  await dialog.getByRole("button", { name: "Notebook löschen" }).click();
  await page.waitForURL("/");
  await expect(page.getByText("Leg dein erstes Notebook an")).toBeVisible();
  expect(await find(notebookId)).toBeNull();
  expect((await files()).data).toEqual([]);

  await page.goto(url);
  await expect(page.getByText("Dieses Notebook gibt es nicht")).toBeVisible();
  await page.getByRole("link", { name: "Alle Notebooks" }).click();
  await page.waitForURL("/");
});

test("scheitert das Löschen, bleibt das Notebook und man kann es wiederholen", async ({
  page,
  notebookId,
}) => {
  await page.goto("/");
  await page.route("**/*", (route) =>
    route.request().method() === "POST" ? route.abort() : route.fallback(),
  );
  await choose(page, "Verträge", "Löschen");
  const dialog = page.getByRole("alertdialog");
  const confirm = dialog.getByRole("button", { name: "Notebook löschen" });
  await confirm.click();
  await expect(dialog.getByRole("alert")).toContainText("nicht geklappt");
  expect(await find(notebookId)).not.toBeNull();

  await page.unrouteAll();
  await confirm.click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Leg dein erstes Notebook an")).toBeVisible();
  expect(await find(notebookId)).toBeNull();
});

for (const kind of ["fremde", "erfundene", "kaputte"] as const) {
  test(`${kind} Notebook-ID in den Server Actions ändert nichts`, async ({
    page,
    notebookId,
  }) => {
    const stranger = await admin.auth.admin.createUser({
      email: `${randomUUID()}@example.com`,
      email_confirm: true,
    });
    const strangerId = stranger.data.user!.id;
    const theirs = await createNotebook(strangerId, "Geheim");
    const path = await addSource(theirs, strangerId);
    // Die Prüfung im Storage lässt nur angekündigte Dateien zu, diese ist es.
    await admin.storage
      .from("sources")
      .upload(path, Buffer.from("%PDF-"), { contentType: "application/pdf" });
    const target = {
      fremde: theirs,
      erfundene: randomUUID(),
      kaputte: "x' or",
    }[kind];

    await page.goto("/");
    await tamper(page, notebookId, target);
    await choose(page, "Verträge", "Umbenennen");
    const field = page.getByRole("textbox", { name: "Titel" });
    await field.fill("Übernommen");
    await field.press("Enter");
    await expect(
      page.getByText("Dieses Notebook gibt es nicht mehr."),
    ).toBeVisible();
    await field.press("Escape");

    await choose(page, "Verträge", "Löschen");
    await page.getByRole("button", { name: "Notebook löschen" }).click();
    await expect(page.getByRole("alertdialog")).toBeHidden();

    expect((await find(theirs))?.title).toBe("Geheim");
    expect((await find(notebookId))?.title).toBe("Verträge");
    const { data } = await admin.storage.from("sources").exists(path);
    expect(data).toBe(true);
    await admin.storage.from("sources").remove([path]);
    await admin.auth.admin.deleteUser(strangerId);
  });
}

test("der Server lehnt ungültige Titel auch ohne unsere Oberfläche ab", async ({
  page,
  notebookId,
}) => {
  await page.goto("/");
  const field = page.getByRole("textbox", { name: "Titel" });
  for (const [title, message] of [
    ["x".repeat(121), /höchstens 120 Zeichen/],
    ["   ", /Gib einen Titel ein/],
  ] as const) {
    await tamper(page, "Harmlos", title);
    await choose(page, "Verträge", "Umbenennen");
    await field.fill("Harmlos");
    await field.press("Enter");
    await expect(page.getByText(message)).toBeVisible();
    await field.press("Escape");
    await page.unrouteAll();
  }
  expect((await find(notebookId))?.title).toBe("Verträge");
});
