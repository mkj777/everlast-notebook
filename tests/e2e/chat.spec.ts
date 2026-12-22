import { randomUUID } from "node:crypto";
import { expect, type APIRequestContext } from "@playwright/test";
import { addPdf } from "./document-setup";
import {
  addReadySource,
  admin,
  createNotebook,
  fixture,
  test as base,
  type Page,
} from "./notebook";

// Die Antworten kommen aus FakeAnswerModel. Ein Wort in der Frage wählt den Ausgang.

/** Mit einer Datei, zu der man fragen kann. */
const test = base.extend<{ sourceId: string }>({
  sourceId: [
    async ({ user, notebookId }, provide) => {
      await provide(await addReadySource(user.id, notebookId));
    },
    { auto: true },
  ],
});

const field = (page: Page) => page.getByRole("textbox", { name: "Frage" });
const log = (page: Page) => page.getByRole("log", { name: "Verlauf" });
const exchange = (page: Page, question: string) =>
  log(page)
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { name: question }) });

async function ask(page: Page, question: string) {
  await field(page).fill(question);
  await field(page).press("Enter");
}

async function stored(notebookId: string) {
  const { data } = await admin
    .from("messages")
    .select("id, role, kind, content, citations")
    .eq("notebook_id", notebookId)
    .order("id")
    .throwOnError();
  return data;
}

test("fragen, Antwort mit Zitaten lesen, neu laden", async ({
  page,
  notebookId,
  sourceId,
}) => {
  await page.goto(`/notebooks/${notebookId}`);
  const send = page.getByRole("button", { name: "Frage senden" });
  await expect(send).toBeDisabled();
  await field(page).fill("Wie lange kann ich");
  await field(page).press("Shift+Enter");
  await field(page).pressSequentially("langsam zurückgeben?");
  await field(page).press("Enter");
  await expect(field(page)).toHaveValue("");
  await expect(page.getByText("Sucht in 1 Datei")).toBeVisible();

  // Solange eine Antwort läuft, lässt sich schon schreiben, aber nicht senden.
  await ask(page, "Und danach?");
  await expect(field(page)).toHaveValue("Und danach?");
  await expect(send).toBeDisabled();

  const answer = exchange(page, "langsam zurückgeben?");
  const check = async () => {
    await expect(answer).toContainText("höchstens 14 Tage.1");
    await expect(answer).toContainText("der volle Preis.2");
    await expect(
      answer.getByRole("button", { name: "Zitat 1, Mietvertrag" }),
    ).toBeVisible();
    const references = answer
      .getByRole("list", { name: "Belege" })
      .getByRole("listitem");
    await expect(references).toHaveCount(2);
    await expect(references.first()).toContainText(
      "Die Rückgabe ist innerhalb von 14 Tagen möglich.",
    );
    await expect(references.first()).toContainText("Mietvertrag, Seite 1");
  };
  await check();
  await expect(send).toBeEnabled();
  await page.reload();
  await check();

  expect(await stored(notebookId)).toMatchObject([
    { role: "user", content: "Wie lange kann ich\nlangsam zurückgeben?" },
    {
      kind: "answer",
      citations: [
        {
          source_id: sourceId,
          page: 1,
          quoted_text: expect.stringContaining("Allgemeines"),
        },
        { source_id: sourceId, page: 1 },
      ],
    },
  ]);
});

test("eine Datei von vor der eigenen Suche wird beim Öffnen durchsuchbar, spätestens mit der Frage", async ({
  page,
  user,
  notebookId,
}) => {
  const id = await addPdf(user.id, notebookId, fixture("gut.pdf"), {
    name: "alt",
    pages: 1,
  });
  const passages = () => admin.from("passages");
  const forget = () => passages().delete().eq("source_id", id).throwOnError();
  const texts = async () =>
    (
      await passages().select("content").eq("source_id", id).throwOnError()
    ).data.map(({ content }) => content);

  await forget();
  await page.goto(`/notebooks/${notebookId}`);
  await expect(field(page)).toBeEnabled();
  await expect.poll(texts, { timeout: 15_000 }).toHaveLength(1);
  const [text] = await texts();
  // Der Text aus dem PDF, nicht der aus dem Test.
  expect(text).not.toContain("Rückgabe");

  await forget();
  await ask(page, "Was steht da?");
  await expect(exchange(page, "Was steht da?")).toContainText("14 Tage");
  expect(await texts()).toEqual([text]);
});

test("steht nichts dazu in den Dateien, sagt die App das, und es bleibt gespeichert", async ({
  page,
  notebookId,
}) => {
  await page.goto(`/notebooks/${notebookId}`);
  await ask(page, "Wie hoch ist der Mindestlohn?");
  const answer = exchange(page, "Mindestlohn");
  await expect(answer).toContainText("Dazu steht nichts in deinen Dateien.");
  await expect(answer.getByRole("alert")).toHaveCount(0);

  // Eine Antwort, die nur Unbekanntes zitiert, kommt gar nicht erst an.
  await ask(page, "Was ist erfunden?");
  await expect(exchange(page, "erfunden")).toContainText("Dazu steht nichts");
  await page.reload();
  await expect(log(page).getByText("Dazu steht nichts")).toHaveCount(2);
  await expect(log(page)).not.toContainText("14 Tage");
});

test("Fehler des Anbieters: verständlich, auch nach dem Neuladen, und wiederholbar", async ({
  page,
  notebookId,
}) => {
  await page.goto(`/notebooks/${notebookId}`);
  await ask(page, "Ist das Modell überlastet?");
  const answer = exchange(page, "überlastet");
  await expect(answer.getByRole("alert")).toContainText(
    "Die KI ist gerade überlastet.",
  );
  await page.reload();
  await answer.getByRole("button", { name: "Erneut versuchen" }).click();
  await expect(answer).toContainText("höchstens 14 Tage");
  await expect(answer.getByRole("alert")).toHaveCount(0);
  expect(await stored(notebookId)).toHaveLength(2);
});

test("leeres Guthaben: Die KI ist nicht verfügbar, und niemand soll in einer Minute wiederkommen", async ({
  page,
  notebookId,
}) => {
  await page.goto(`/notebooks/${notebookId}`);
  await ask(page, "Ist noch Guthaben da?");
  const problem = exchange(page, "Guthaben").getByRole("alert");
  await expect(problem).toContainText("Die KI ist gerade nicht verfügbar.");
  await expect(problem).not.toContainText("Minute");
});

test("während der Antwort neu laden: sie läuft weiter und kommt genau einmal", async ({
  page,
  notebookId,
}) => {
  await page.goto(`/notebooks/${notebookId}`);
  await ask(page, "Geht das auch langsam?");
  await expect.poll(() => stored(notebookId)).toHaveLength(1);
  await page.reload();
  await expect(page.getByText("Sucht in 1 Datei")).toBeVisible();
  await expect(exchange(page, "langsam")).toContainText("höchstens 14 Tage", {
    timeout: 15_000,
  });
  expect(await stored(notebookId)).toHaveLength(2);
});

test("starb der Server mitten in der Antwort, lässt sie sich wiederholen", async ({
  page,
  user,
  notebookId,
}) => {
  await admin
    .from("messages")
    .insert({
      user_id: user.id,
      notebook_id: notebookId,
      role: "user",
      content: "Hängt das?",
      asked_at: new Date(Date.now() - 120_000).toISOString(),
    })
    .throwOnError();
  await page.goto(`/notebooks/${notebookId}`);
  const answer = exchange(page, "Hängt das?");
  await expect(answer).toContainText("Die Antwort wurde abgebrochen.");
  await answer.getByRole("button", { name: "Erneut versuchen" }).click();
  await expect(answer).toContainText("höchstens 14 Tage");
});

for (const lost of ["Frage", "Antwort"] as const) {
  test(`${lost} geht unterwegs verloren: Es wird trotzdem nur einmal gefragt`, async ({
    page,
    notebookId,
  }) => {
    let online = false;
    await page.route("**/api/notebooks/*/messages", async (route) => {
      if (online) return route.continue();
      if (lost === "Antwort" && route.request().method() === "POST")
        await route.fetch();
      await route.abort();
    });
    await page.goto(`/notebooks/${notebookId}`);
    await ask(page, "Kommt das an?");
    const answer = exchange(page, "Kommt das an?");
    await expect(answer).toContainText("Der Server ist nicht zu erreichen.");
    online = true;
    await answer.getByRole("button", { name: "Erneut versuchen" }).click();
    await expect(answer).toContainText("höchstens 14 Tage");
    expect(await stored(notebookId)).toHaveLength(2);
  });
}

test("Antwort und Ausschnitt sind nur Text, eine entfernte Datei bleibt lesbar", async ({
  page,
  user,
  notebookId,
}) => {
  const evil =
    "<img src=x onerror=alert(1)> [Klick](https://example.com) ![](https://example.com/x.png)";
  const { data: question } = await admin
    .from("messages")
    .insert({
      user_id: user.id,
      notebook_id: notebookId,
      role: "user",
      content: evil,
      asked_at: new Date().toISOString(),
    })
    .select()
    .single()
    .throwOnError();
  await admin
    .from("messages")
    .insert({
      user_id: user.id,
      notebook_id: notebookId,
      role: "assistant",
      kind: "answer",
      content: evil,
      answer_to: question.id,
      citations: [
        {
          source_id: randomUUID(),
          page: 2,
          quoted_text: evil,
          excerpt: evil,
          positions: [evil.length],
        },
      ],
    })
    .throwOnError();
  await page.goto(`/notebooks/${notebookId}`);
  await expect(log(page).getByText("<img src=x")).toHaveCount(3);
  await expect(log(page).locator("img, a")).toHaveCount(0);
  await expect(log(page).getByRole("listitem")).toContainText("Datei entfernt");
  // Was sich nicht öffnen lässt, ist kein Button.
  await expect(log(page).getByRole("button")).toHaveCount(0);
});

const options = (page: Page) =>
  page.getByRole("button", { name: "Optionen für Verträge" });

async function openClearDialog(page: Page) {
  await options(page).click();
  await page.getByRole("menuitem", { name: "Verlauf leeren" }).click();
}

const clearDialog = (page: Page) =>
  page.getByRole("alertdialog", { name: "Verlauf leeren?" });

test("nachfragen, ohne das Thema zu wiederholen, und den Verlauf leeren", async ({
  page,
  notebookId,
}) => {
  /** Den Eintrag gibt es nur, wenn etwas zu leeren ist. */
  const expectNothingToClear = async () => {
    await options(page).click();
    await expect(page.getByRole("menuitem")).toHaveText([
      "Umbenennen",
      "Löschen",
    ]);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
  };
  await page.goto(`/notebooks/${notebookId}`);
  await expect(field(page)).toBeEnabled();
  await expectNothingToClear();
  await ask(page, "Kann ich etwas zurückgeben?");
  await expect(exchange(page, "zurückgeben")).toContainText("14 Tage");
  await ask(page, "Und was steht dort zu den Kosten?");
  await expect(exchange(page, "dort")).toContainText(
    "Die Rücksendung kostet 5 Euro.",
  );

  await openClearDialog(page);
  await expect(clearDialog(page)).toContainText("Deine Dateien bleiben");
  await page.keyboard.press("Enter");
  // Der Fokus lag auf „Abbrechen“.
  await expect(clearDialog(page)).toHaveCount(0);
  await expect(options(page)).toBeFocused();
  await expect(log(page).getByRole("article")).toHaveCount(2);

  // Ohne Verbindung bleibt alles, wie es war.
  const messages = "**/api/notebooks/*/messages";
  await page.route(messages, (route) => route.abort());
  await openClearDialog(page);
  const confirm = clearDialog(page).getByRole("button", {
    name: "Verlauf leeren",
  });
  await confirm.click();
  await expect(clearDialog(page).getByRole("alert")).toContainText(
    "der Verlauf ist noch da",
  );
  await page.unroute(messages);
  await confirm.click();
  await expect(page.getByText("Was möchtest du wissen?")).toBeVisible();
  await expect(options(page)).toBeFocused();
  await expectNothingToClear();
  expect(await stored(notebookId)).toEqual([]);

  // Auch das Modell weiß nichts mehr davon.
  await ask(page, "Und was steht dort zu den Kosten?");
  await expect(exchange(page, "dort")).toContainText("Dazu steht nichts");
});

test("während einer Antwort leeren: Sie kommt nicht wieder, und man kann gleich neu fragen", async ({
  page,
  notebookId,
}) => {
  await page.goto(`/notebooks/${notebookId}`);
  const late = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      response.url().endsWith("/messages"),
  );
  await ask(page, "Geht das auch langsam?");
  await expect.poll(() => stored(notebookId)).toHaveLength(1);
  await openClearDialog(page);
  await clearDialog(page)
    .getByRole("button", { name: "Verlauf leeren" })
    .click();
  await expect(log(page).getByRole("article")).toHaveCount(0);
  await ask(page, "Und jetzt?");
  await expect(exchange(page, "Und jetzt?")).toContainText("14 Tage");
  await late;
  await expect(log(page).getByRole("article")).toHaveCount(1);
  await page.reload();
  await expect(log(page).getByRole("article")).toHaveCount(1);
  await expect(log(page)).not.toContainText("langsam");
});

test(
  "auf dem Handy: der Verlauf ist gleich da, nichts läuft über",
  { tag: "@handy" },
  async ({ page, notebookId }) => {
    await page.goto(`/notebooks/${notebookId}`);
    await page.getByRole("tab", { name: "Chat" }).click();
    await ask(page, `Was heißt ${"Donaudampfschifffahrt".repeat(8)}?`);
    await expect(log(page)).toContainText("höchstens 14 Tage");
    await page.reload();
    await expect(log(page)).toBeVisible();
    await field(page).fill("x".repeat(1001));
    await expect(page.getByText("1001 von höchstens 1000")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Frage senden" }),
    ).toBeDisabled();
    for (const part of [
      "document.documentElement",
      "document.querySelector('[role=log]')",
    ])
      expect(
        await page.evaluate(`${part}.scrollWidth - ${part}.clientWidth`),
      ).toBeLessThanOrEqual(0);
  },
);

test.describe("ohne unsere Oberfläche", () => {
  const post = (request: APIRequestContext, notebookId: string, data: object) =>
    request.post(`/api/notebooks/${notebookId}/messages`, { data });

  test("fremde und erfundene Notebooks ergeben denselben Fehler und verraten nichts", async ({
    page: { request },
    user,
    notebookId,
  }) => {
    void user;
    const { data } = await admin.auth.admin.createUser({
      email: `${randomUUID()}@example.com`,
      email_confirm: true,
    });
    const strangerId = data.user!.id;
    const theirs = await createNotebook(strangerId, "Geheim");
    await addReadySource(strangerId, theirs);
    const { data: question } = await admin
      .from("messages")
      .insert({
        user_id: strangerId,
        notebook_id: theirs,
        role: "user",
        content: "Geheime Frage",
      })
      .select()
      .single()
      .throwOnError();

    for (const id of [theirs, randomUUID(), "keine-uuid"]) {
      const asked = await post(request, id, { question: "Was steht da?" });
      expect(asked.status()).toBe(404);
      expect(await asked.json()).toEqual({ error: "not_found" });
      const retried = await post(request, id, { retryOf: question.id });
      expect(retried.status()).toBe(404);
      const list = await request.get(`/api/notebooks/${id}/messages`);
      expect(await list.text()).not.toContain("Geheime");
      const cleared = await request.delete(`/api/notebooks/${id}/messages`);
      expect(cleared.status()).toBe(404);
      expect(await cleared.json()).toEqual({ error: "not_found" });
    }
    // Auch nicht über das eigene Notebook.
    const retried = await post(request, notebookId, { retryOf: question.id });
    expect(retried.status()).toBe(404);
    expect(await stored(theirs)).toHaveLength(1);
    await admin.auth.admin.deleteUser(strangerId);
  });

  test("lehnt unsinnige Fragen ab", async ({
    page: { request },
    notebookId,
  }) => {
    for (const data of [
      {},
      { question: 5 },
      { question: " " },
      { question: "x".repeat(1001) },
      { retryOf: "1" },
      { retryOf: -1 },
      { question: "Warum?", retryOf: 1 },
    ])
      expect((await post(request, notebookId, data)).status()).toBe(400);
    expect(await stored(notebookId)).toEqual([]);
  });

  test("doppelt abgeschickt wird einmal gefragt, mehr als 30 pro Minute nie", async ({
    page: { request },
    user,
    notebookId,
  }) => {
    const statuses = await Promise.all(
      [1, 2, 3].map(async () =>
        (await post(request, notebookId, { question: "langsam?" })).status(),
      ),
    );
    expect(statuses.sort()).toEqual([201, 409, 409]);
    // Die Fragen 2 bis 29 trägt der Test selbst ein, das geht schneller.
    await admin
      .from("question_attempts")
      .insert(Array.from({ length: 28 }, () => ({ user_id: user.id })))
      .throwOnError();
    const last = await post(request, notebookId, { question: "Frage 30" });
    expect(last.status()).toBe(201);
    const refused = await post(request, notebookId, { question: "Frage 31" });
    expect(refused.status()).toBe(429);
    expect(await refused.json()).toEqual({ error: "user_limit" });
    expect(await stored(notebookId)).toHaveLength(4);
  });
});
