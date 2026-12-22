import { chromium, expect, type Page } from "@playwright/test";
import type { Exchange } from "../../src/modules/conversation/domain/exchange";
import type { Source } from "../../src/modules/sources/domain/source";
import { describeError, Problem, readAccess, type Access } from "./access.ts";

/** Gemini braucht manchmal 15 Sekunden und mehr. Nach 75 Sekunden gibt die App selbst auf. */
const ANSWER_MS = 90_000;
const IMPORT_MS = 180_000;
const DELETE_MS = 60_000;

export type Pdf = { name: string; mimeType: string; buffer: Buffer };

/** Führt einen Schritt aus und sagt, ob er geklappt hat und sonst, warum nicht. */
export type Step = <T>(name: string, action: () => Promise<T>) => Promise<T>;

/** Meldet sich an und führt `work` aus. Scheitert etwas, endet das Programm mit einem Fehlercode. */
export async function runSignedIn(
  work: (page: Page, step: Step) => Promise<string>,
) {
  let access: Access | undefined;
  let reported: unknown;
  const step: Step = async (name, action) => {
    const start = performance.now();
    try {
      const result = await action();
      const seconds = (performance.now() - start) / 1000;
      console.log(`✓ ${name} (${seconds.toFixed(1).replace(".", ",")} s)`);
      return result;
    } catch (error) {
      reported = error;
      console.error(`✗ ${name}: ${describeError(error, access)}`);
      throw error;
    }
  };

  try {
    access = await readAccess();
    const { origin } = access;
    const signedIn = access;
    const browser = await step("Browser starten", () =>
      chromium.launch().catch((error: Error) => {
        throw /Executable doesn't exist/.test(error.message)
          ? new Problem(
              "Chromium fehlt. Einmal ausführen: pnpm exec playwright install chromium",
            )
          : error;
      }),
    );
    try {
      const page = await browser.newPage({ baseURL: origin, locale: "de-DE" });
      await step("Anmelden", () => signIn(page, signedIn));
      console.log(`\n${await work(page, step)}`);
    } finally {
      await browser.close();
    }
  } catch (error) {
    if (error !== reported) console.error(describeError(error, access));
    console.error("\nNicht geschafft.");
    process.exitCode = 1;
  }
}

async function signIn(page: Page, { origin, email, password }: Access) {
  await page.goto("/login");
  const field = page.getByLabel("Passwort");
  await field.waitFor().catch(() => {});
  // Erst nachsehen, wo wir sind. Das Passwort geht nur an die eingegebene Adresse.
  if (new URL(page.url()).origin !== origin || !(await field.isVisible()))
    throw new Problem("Unter dieser Adresse steht keine Anmeldung der App.");
  await page.getByLabel("E-Mail").fill(email);
  await field.fill(password);
  await page.getByRole("button", { name: "Anmelden" }).click();

  const home = page.getByRole("heading", { level: 1, name: "Notebooks" });
  const refusal = page.locator("form").getByRole("alert").getByText(/\S/);
  await home.or(refusal).first().waitFor();
  if (await refusal.isVisible())
    throw new Problem(`Die App meldet: ${await refusal.innerText()}`);
}

const NOTEBOOK_PATH = /^\/notebooks\/([\w-]+)$/;

export async function listNotebooks(page: Page) {
  await page.goto("/");
  // Liste und leerer Zustand haben beide diesen Button. Vorher lädt die Liste noch.
  await page.getByRole("button", { name: "Neues Notebook" }).waitFor();
  const links = await page
    .getByRole("main")
    .getByRole("listitem")
    .getByRole("link")
    .all();
  return Promise.all(
    links.map(async (link) => ({
      id: NOTEBOOK_PATH.exec((await link.getAttribute("href")) ?? "")![1]!,
      title: await link.locator("span").first().innerText(),
    })),
  );
}

export async function createNotebook(page: Page, title: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "Neues Notebook" }).click();
  await page.waitForURL(({ pathname }) => NOTEBOOK_PATH.test(pathname));
  const id = NOTEBOOK_PATH.exec(new URL(page.url()).pathname)![1]!;
  try {
    const heading = page.getByRole("heading", { level: 1 });
    await heading.getByRole("button").click();
    await page.getByRole("textbox", { name: "Titel" }).fill(title);
    await page.keyboard.press("Enter");
    await heading.getByText(title, { exact: true }).waitFor();
  } catch (error) {
    // Ohne seinen Titel fände es der nächste Lauf nicht wieder.
    await deleteNotebook(page, id);
    throw error;
  }
  return id;
}

/** Löscht genau dieses Notebook. Nur für Notebooks, die derselbe Lauf angelegt hat. */
export async function deleteNotebook(page: Page, id: string) {
  await openNotebook(page, id);
  await page.getByRole("button", { name: /^Optionen für/ }).click();
  await page.getByRole("menuitem", { name: "Löschen" }).click();
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button", { name: "Notebook löschen" }).click();
  const refusal = dialog.getByRole("alert");
  await Promise.race([
    page.waitForURL("/", { timeout: DELETE_MS }),
    refusal.waitFor({ timeout: DELETE_MS }).then(async () => {
      throw new Problem(`Die App meldet: ${await refusal.innerText()}`);
    }),
  ]);
}

export async function openNotebook(page: Page, id: string) {
  await page.goto(`/notebooks/${id}`);
  await page.getByRole("tabpanel", { name: "Dateien" }).waitFor();
}

/** Lädt ein PDF ins offene Notebook und wartet, bis man dazu fragen kann. */
export async function upload(page: Page, pdf: Pdf) {
  await page.locator('input[type="file"]').setInputFiles(pdf);
  const tile = page
    .getByRole("tabpanel", { name: "Dateien" })
    .getByRole("listitem")
    .filter({ hasText: pdf.name.replace(/\.pdf$/, "") })
    .filter({ hasNotText: /Wird (hochgeladen|verarbeitet)/ });
  await tile.waitFor({ timeout: IMPORT_MS });
  // Zuletzt steht der Umfang oder der Grund, warum es nicht geklappt hat.
  const info = (await tile.innerText()).trim().split("\n").at(-1)!;
  if (!/\d+ Seiten?$/.test(info))
    throw new Problem(`Die App meldet zur Datei: ${info}`);
}

/** Stellt eine Frage im offenen Notebook und wartet auf das Ergebnis, auch auf einen Fehler. */
export async function ask(page: Page, question: string) {
  const field = page.getByRole("textbox", { name: "Frage" });
  const articles = page
    .getByRole("log", { name: "Verlauf" })
    .getByRole("article");
  const before = await articles.count();
  await field.fill(question);
  await field.press("Enter");
  const article = articles.nth(before);
  const problem = article.getByRole("alert");
  const citation = article.getByRole("button", { name: /^Zitat 1\b/ }).first();
  const noMatch = article.getByText("Dazu steht nichts in deinen Dateien.");
  await citation
    .or(problem)
    .or(noMatch)
    .first()
    .waitFor({ timeout: ANSWER_MS });
  if (await problem.isVisible())
    return {
      problem: await problem.locator("p").innerText(),
      citation: null,
    };
  return { citation: (await citation.isVisible()) ? citation : null };
}

/** Öffnet ein Zitat und wartet, bis die Stelle im PDF markiert und zu sehen ist. */
export async function openCitation(
  page: Page,
  citation: NonNullable<Awaited<ReturnType<typeof ask>>["citation"]>,
) {
  await citation.click();
  const viewer = page.getByRole("region", { name: "Dokument" });
  const mark = viewer.locator("[data-current]").first();
  const missing = viewer.getByText("Ließ sich nicht markieren.");
  await mark.or(missing).first().waitFor();
  if (await missing.isVisible())
    throw new Problem("Das PDF ist offen, aber die Stelle ist nicht markiert.");
  await expect(mark).toBeInViewport({ timeout: 10_000 });
}

/** Leert den Verlauf des offenen Notebooks. */
export async function clearChat(page: Page) {
  await page.getByRole("button", { name: /^Optionen für/ }).click();
  await page.getByRole("menuitem", { name: "Verlauf leeren" }).click();
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button", { name: "Verlauf leeren" }).click();
  await dialog.waitFor({ state: "hidden" });
}

export const readSources = (page: Page, id: string) =>
  read<Source[]>(page, `/api/notebooks/${id}/sources`);

export const readExchanges = (page: Page, id: string) =>
  read<Exchange[]>(page, `/api/notebooks/${id}/messages`);

async function read<T>(page: Page, path: string): Promise<T> {
  const response = await page.request.get(path);
  if (!response.ok())
    throw new Problem(`Der Server antwortet mit ${response.status()}.`);
  return response.json();
}
