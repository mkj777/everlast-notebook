import { readFile } from "node:fs/promises";
import { expect, type FileChooser, type Locator } from "@playwright/test";
import {
  addReadySource,
  admin,
  createNotebook,
  fixture,
  test,
  type Page,
} from "./notebook";

const tile = (page: Page, name: string | RegExp) =>
  page
    .getByRole("tabpanel", { name: "Dateien" })
    .getByRole("listitem")
    .filter({ has: page.getByRole("button", { name }) });

/** Der Server liest zwei PDFs zugleich. Laufen alle Tests, wartet eine Datei auch auf die aus anderen. */
const READ = { timeout: 30_000 };

async function choose(
  page: Page,
  files: Parameters<FileChooser["setFiles"]>[0],
) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Datei hinzufügen" }).click();
  await (await chooser).setFiles(files);
}

/** Zieht Dateien aus dem Dateimanager auf ein Element. */
async function drop(target: Locator, names: string[]) {
  const files = await Promise.all(
    names.map(async (name) => ({
      name,
      base64: (await readFile(fixture(name))).toString("base64"),
    })),
  );
  const dataTransfer = await target.page().evaluateHandle((contents) => {
    const transfer = new DataTransfer();
    for (const { name, base64 } of contents)
      transfer.items.add(
        new File([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], name),
      );
    return transfer;
  }, files);
  await target.dispatchEvent("dragover", { dataTransfer });
  await target.dispatchEvent("drop", { dataTransfer });
}

test("hochladen, neu laden, öffnen und entfernen", async ({
  page,
  notebookId,
}) => {
  await page.goto(`/notebooks/${notebookId}`);
  await expect(
    page.getByRole("heading", { level: 1, name: "Verträge" }),
  ).toBeVisible();
  await expect(page.getByText("Füge deine erste Datei hinzu")).toBeVisible();

  await choose(page, fixture("gut.pdf"));
  await expect(tile(page, /^gut/)).toContainText("PDF, 1 Seite", READ);
  await page.reload();
  await expect(tile(page, /^gut/)).toContainText("PDF, 1 Seite");

  await tile(page, /^gut/)
    .getByRole("button", { name: /^gut PDF/ })
    .click();
  await expect(
    page
      .getByRole("region", { name: "Dokument" })
      .getByRole("group", { name: "Seite 1" })
      .locator("canvas"),
  ).toBeVisible();

  await tile(page, /^gut/).hover();
  await page.getByRole("button", { name: "gut entfernen" }).click();
  const dialog = page.getByRole("alertdialog", { name: "„gut“ entfernen?" });
  await dialog.getByRole("button", { name: "Abbrechen" }).click();
  await expect(dialog).toBeHidden();
  await expect(tile(page, /^gut/)).toBeVisible();

  await tile(page, /^gut/).hover();
  await page.getByRole("button", { name: "gut entfernen" }).click();
  await dialog.getByRole("button", { name: "Datei entfernen" }).click();
  await expect(page.getByText("Füge deine erste Datei hinzu")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Datei hinzufügen" }),
  ).toBeFocused();
  await page.reload();
  await expect(page.getByText("Füge deine erste Datei hinzu")).toBeVisible();
});

const FAILURES = [
  ["kein-pdf", "Kein PDF", "Diese Datei ist kein PDF"],
  ["kaputt", "Datei beschädigt", "Diese Datei ist beschädigt"],
  ["passwort", "Mit Passwort geschützt", "Speichere eine Kopie ohne Passwort"],
  ["scan", "Kein lesbarer Text", "Texterkennung (OCR) wird nicht unterstützt"],
  ["301-seiten", "Mehr als 300 Seiten", "Teile sie in mehrere PDFs auf"],
  ["speicherbombe", "Zu aufwendig", "zu aufwendig zum Lesen"],
] as const;

test("mehrere Dateien ablegen, jede sagt, was ihr fehlt und was hilft", async ({
  page,
  notebookId,
}) => {
  await page.goto(`/notebooks/${notebookId}`);
  await drop(page.getByRole("tabpanel", { name: "Chat" }), [
    ...FAILURES.map(([name]) => `${name}.pdf`),
    "gut.pdf",
  ]);
  for (const [name, short, help] of FAILURES) {
    const button = tile(page, new RegExp(`^${name}`));
    await expect(button).toContainText(short, READ);
    await button.getByRole("button", { name: short }).click();
    await expect(page.getByRole("region", { name: "Dokument" })).toContainText(
      help,
    );
  }
  await expect(tile(page, /^gut/)).toContainText("PDF, 1 Seite", READ);
});

test("liegt schon etwas da, geht es bei den Dateien weiter: Klick und Ablegen", async ({
  page,
  user,
  notebookId,
}) => {
  await addReadySource(user.id, notebookId);
  await page.goto(`/notebooks/${notebookId}`);
  const area = page.getByRole("tabpanel", { name: "Dateien" });
  const add = area.getByRole("button", { name: "Datei hinzufügen" });
  await expect(add).toContainText("oder PDFs hierher ziehen");
  // Nur dort, nicht noch einmal in der Kopfzeile.
  await expect(
    page.getByRole("button", { name: "Datei hinzufügen" }),
  ).toHaveCount(1);

  await choose(page, fixture("gut.pdf"));
  await expect(tile(page, /^gut/)).toContainText("PDF, 1 Seite", READ);
  await drop(add, ["scan.pdf"]);
  await expect(tile(page, /^scan/)).toContainText("Kein lesbarer Text", READ);

  // Auf dem Tablet verdeckt das Dokument die Dateien. Dann steht der Button in der Kopfzeile.
  await page.setViewportSize({ width: 800, height: 900 });
  await tile(page, /^gut/)
    .getByRole("button", { name: /^gut PDF/ })
    .click();
  await expect(area).toBeHidden();
  await choose(page, fixture("kein-pdf.pdf"));
  await page.getByRole("button", { name: "Schließen" }).click();
  await expect(tile(page, /^kein-pdf/)).toContainText("Kein PDF");
});

test("zu groß: gar nicht erst hochladen", async ({ page, notebookId }) => {
  await page.goto(`/notebooks/${notebookId}`);
  const pdf = await readFile(fixture("gut.pdf"));
  await choose(page, {
    name: "groß.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.concat([pdf, Buffer.alloc(20 * 1024 * 1024, " ")]),
  });
  await expect(tile(page, /^groß/)).toContainText("Größer als 20 MB");
  // Hier geht nichts verloren, also fragt die App nicht nach.
  await page.getByRole("button", { name: "groß entfernen" }).click();
  await expect(page.getByText("Füge deine erste Datei hinzu")).toBeVisible();
});

test("die 31. Datei: Was noch passt, kommt an, der Rest sagt, was hilft", async ({
  page,
  user,
  notebookId,
}) => {
  await admin
    .from("sources")
    .insert(
      Array.from({ length: 29 }, (_, index) => ({
        user_id: user.id,
        notebook_id: notebookId,
        filename: `Beleg ${index + 1}.pdf`,
        size_bytes: 1,
        status: "failed",
        error_code: "no_text",
      })),
    )
    .throwOnError();
  await page.goto(`/notebooks/${notebookId}`);
  const pdf = await readFile(fixture("gut.pdf"));
  await choose(
    page,
    ["neu 1", "neu 2", "neu 3"].map((name) => ({
      name: `${name}.pdf`,
      mimeType: "application/pdf",
      buffer: pdf,
    })),
  );
  const added = tile(page, /^neu/);
  const refused = added.filter({ hasText: "Mehr als 30 Dateien" });
  await expect(refused).toHaveCount(2);
  await expect(added.filter({ hasText: "PDF, 1 Seite" })).toHaveCount(1, READ);
  await refused
    .first()
    .getByRole("button", { name: /^neu . Mehr/ })
    .click();
  await expect(page.getByRole("region", { name: "Dokument" })).toContainText(
    "In ein Notebook passen höchstens 30 Dateien",
  );

  // Voll: Nichts lädt mehr zum Hinzufügen ein. Wer trotzdem etwas ablegt, erfährt, warum es nicht geht.
  const add = page.getByRole("button", { name: "Datei hinzufügen" });
  const full = page.getByText("Mehr als 30 Dateien passen nicht hinein.");
  await expect(full).toBeInViewport();
  await expect(add).toHaveCount(0);
  await drop(full, ["scan.pdf"]);
  await expect(tile(page, /^scan/)).toContainText("Mehr als 30 Dateien");

  // Eine entfernte Datei macht Platz.
  await tile(page, /^Beleg 1 /).hover();
  await page.getByRole("button", { name: "Beleg 1 entfernen" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Datei entfernen" })
    .click();
  await expect(tile(page, /^Beleg 1 /)).toHaveCount(0);
  await expect(full).toHaveCount(0);
  await expect(add).toBeFocused();
  await choose(page, fixture("gut.pdf"));
  await expect(tile(page, /^gut/)).toContainText("PDF, 1 Seite", READ);
});

test("abgebrochener Upload und abgebrochene Verarbeitung", async ({
  page,
  user,
  notebookId,
}) => {
  await page.goto(`/notebooks/${notebookId}`);
  await page.route("**/storage/v1/**", (route) => route.abort());
  await choose(page, fixture("gut.pdf"));
  await expect(tile(page, /^gut/)).toContainText("Hochladen abgebrochen");
  await expect
    .poll(async () => {
      const { data } = await admin
        .from("sources")
        .select("error_code")
        .eq("notebook_id", notebookId);
      return data?.map((row) => row.error_code);
    })
    .toEqual(["upload_aborted"]);
  await page.unroute("**/storage/v1/**");

  // Der Server starb vor sieben Minuten. Die Datei liegt noch da.
  const { data: source } = await admin
    .from("sources")
    .insert({
      user_id: user.id,
      notebook_id: notebookId,
      filename: "hängt.pdf",
      size_bytes: 10_000,
    })
    .select()
    .single()
    .throwOnError();
  await admin.storage
    .from("sources")
    .upload(source.storage_path, await readFile(fixture("gut.pdf")), {
      contentType: "application/pdf",
    });
  await admin
    .from("sources")
    .update({
      status: "processing",
      processing_started_at: new Date(Date.now() - 7 * 60_000).toISOString(),
    })
    .eq("id", source.id)
    .throwOnError();
  await page.reload();
  const stuck = tile(page, /^hängt/);
  await expect(stuck).toContainText("Verarbeitung abgebrochen");
  await stuck.getByRole("button", { name: /^hängt Verarbeitung/ }).click();
  await page.getByRole("button", { name: "Erneut versuchen" }).click();
  await expect(stuck).toContainText("PDF, 1 Seite", READ);
});

test("Dateinamen sind nur Text", async ({ page, notebookId }) => {
  await page.goto(`/notebooks/${notebookId}`);
  await choose(page, {
    name: "<img src=x onerror=alert(1)>\u202Efdp.pdf",
    mimeType: "application/pdf",
    buffer: await readFile(fixture("gut.pdf")),
  });
  await expect(
    tile(page, "<img src=x onerror=alert(1)> fdp PDF, 1 Seite"),
  ).toBeVisible(READ);
  await expect(page.locator("img")).toHaveCount(0);
});

test("fremde und erfundene Notebooks gibt es nicht", async ({ page, user }) => {
  void user;
  const { data } = await admin.auth.admin.createUser({
    email: `${crypto.randomUUID()}@example.com`,
    email_confirm: true,
  });
  const theirs = await createNotebook(data.user!.id, "Geheim");
  for (const id of [theirs, crypto.randomUUID(), "keine-uuid"]) {
    await page.goto(`/notebooks/${id}`);
    await expect(page.getByText("Dieses Notebook gibt es nicht")).toBeVisible();
    await expect(page.getByText("Geheim")).toHaveCount(0);
  }
  await admin.auth.admin.deleteUser(data.user!.id);
});

test(
  "auf dem Handy: ein Bereich zur Zeit, nichts läuft über",
  { tag: "@handy" },
  async ({ page, notebookId }) => {
    await page.goto(`/notebooks/${notebookId}`);
    await choose(page, fixture("scan.pdf"));
    await expect(tile(page, /^scan/)).toContainText("Kein lesbarer Text");
    // Ohne Maus gibt es nichts zu ziehen.
    const add = page.getByRole("button", { name: "Datei hinzufügen" });
    await expect(add).toHaveCount(1);
    await expect(page.getByText("hierher ziehen")).toBeHidden();
    await choose(page, fixture("kein-pdf.pdf"));
    await expect(tile(page, /^kein-pdf/)).toContainText("Kein PDF");
    await page.getByRole("button", { name: /^scan Kein/ }).click();
    await expect(page.getByRole("tabpanel", { name: "Dateien" })).toBeHidden();
    await expect(page.getByText("Diese Datei enthält keinen")).toBeVisible();
    await page.getByRole("button", { name: "Zurück zu den Dateien" }).click();
    await page.getByRole("tab", { name: "Chat" }).click();
    // Im Chat sind die Dateien nicht zu sehen, hinzufügen kann man trotzdem.
    await expect(add).toHaveCount(1);
    await add.click({ trial: true });
    const question = page.getByRole("textbox", { name: "Frage" });
    await expect(question).toBeDisabled();
    await expect(question).toHaveAttribute(
      "placeholder",
      "Füge zuerst eine Datei hinzu",
    );
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  },
);

for (const lost of ["Aufruf", "Antwort"] as const) {
  test(`Start der Verarbeitung: ${lost} verloren, die Datei wird trotzdem bereit`, async ({
    page,
    notebookId,
  }) => {
    await page.route(
      "**/api/sources/*/process",
      async (route) => {
        if (lost === "Antwort") await route.fetch();
        await route.abort();
      },
      { times: 1 },
    );
    await page.goto(`/notebooks/${notebookId}`);
    await choose(page, fixture("gut.pdf"));
    await expect(tile(page, /^gut/)).toContainText("PDF, 1 Seite", READ);
  });
}
