import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { chromium, devices, type Browser, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import {
  createNotebook,
  openCitation,
  openNotebook,
  signIn,
  upload,
  type Step,
} from "./app.ts";
import { fill } from "./fill.ts";
import { readSample, type Sample } from "./sample.ts";

// Macht die Bilder für das README: die Übersicht und ein Notebook mit offenem Zitat, für Desktop und Handy.
//
//   pnpm dev                 in einem zweiten Terminal, mit GEMINI_API_KEY für echte Antworten (rund 1 Cent)
//   pnpm demo:screenshots    andere Adresse: --url http://localhost:3268
//
// Der Probelauf ohne Gemini braucht `SEARCH_INDEX=fake pnpm dev` und `--fake`. Seine Antworten sind Platzhalter,
// und das Zitat steht nicht im PDF. Diese Bilder landen deshalb unter `test-results/readme`.
//
// Alles entsteht mit einem eigenen Nutzer in der lokalen Supabase, der am Ende wieder verschwindet. Danach
// ersetzen diese Zeilen den Kommentar „BILDER“ im README:
//
//   ![Am Desktop: links die Datei, in der Mitte die Antwort, rechts die markierte Stelle im PDF](docs/images/notebook-desktop.png)
//
//   <img src="docs/images/chat-handy.png" width="260" alt="Am Handy: Antwort mit Zitaten"> <img src="docs/images/dokument-handy.png" width="260" alt="Am Handy: die markierte Stelle im PDF">

const DESKTOP = { width: 1440, height: 900 };
/** Damit die Übersicht nach etwas aussieht. Die PDFs liegen schon für die Tests im Repo. */
const OTHERS = [
  { title: "Datenschutz im Betrieb", file: "bdsg.pdf" },
  { title: "Wie misst man gute Antworten?", file: "ragas.pdf" },
];

const fake = process.argv.includes("--fake");
const FOLDER = fake ? "test-results/readme" : "docs/images";
const url = new URL(
  process.argv[process.argv.indexOf("--url") + 1 || Infinity] ??
    "http://localhost:3000",
);
const database = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
for (const address of [url.href, database])
  if (!["127.0.0.1", "localhost"].includes(URL.parse(address)?.hostname ?? ""))
    throw new Error(`Die Bilder entstehen nur lokal, nicht mit „${address}“.`);

const admin = createClient(database, process.env.SUPABASE_SECRET_KEY ?? "");

const step: Step = async (name, action) => {
  const result = await action();
  console.log(`✓ ${name}`);
  return result;
};

/** Fragen, auf die das Beispielmodell etwas antwortet. */
const sample = (): Sample => ({
  ...readSample(),
  ...(fake && {
    questions: [
      { text: "Kann ich etwas zurückgeben?", pages: 1 },
      { text: "Wie hoch ist der Mindestlohn?", pages: 0 },
    ],
  }),
});

async function createUser() {
  const account = {
    email: `${randomUUID()}@example.com`,
    password: randomUUID(),
  };
  const { data, error } = await admin.auth.admin.createUser({
    ...account,
    email_confirm: true,
  });
  if (error) throw error;
  return { ...account, id: data.user.id };
}

async function removeUser(id: string) {
  const { data } = await admin
    .from("sources")
    .select("storage_path")
    .eq("user_id", id)
    .throwOnError();
  const paths = data.map((row) => row.storage_path as string);
  if (paths.length > 0) await admin.storage.from("sources").remove(paths);
  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) throw error;
}

async function shoot(page: Page, name: string) {
  await page.mouse.move(0, 0);
  // Der Knopf des Dev-Servers liegt sonst mit im Bild.
  await page.addStyleTag({ content: "nextjs-portal { display: none }" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState("networkidle");
  await page.screenshot({
    path: `${FOLDER}/${name}.png`,
    animations: "disabled",
  });
  console.log(`✓ ${FOLDER}/${name}.png`);
}

/** Zeigt die Antwort auf die erste Frage und öffnet ihr erstes Zitat. */
async function openFirstCitation(page: Page) {
  const citation = page
    .getByRole("log", { name: "Verlauf" })
    .getByRole("article")
    .first()
    .getByRole("button", { name: /^Zitat 1\b/ })
    .first();
  await openCitation(page, citation).catch((error: Error) => {
    if (!fake) throw error;
  });
}

async function takePictures(browser: Browser, user: Account) {
  const session = {
    baseURL: url.origin,
    locale: "de-DE",
    reducedMotion: "reduce",
  } as const;
  const access = { ...user, origin: url.origin };
  const page = await browser.newPage({ ...session, viewport: DESKTOP });
  await step("Anmelden", () => signIn(page, access));
  for (const { title, file } of OTHERS)
    await step(`Notebook „${title}“`, async () => {
      await openNotebook(page, await createNotebook(page, title));
      await upload(page, {
        name: file,
        mimeType: "application/pdf",
        buffer: readFileSync(`tests/fixtures/retrieval/${file}`),
      });
    });
  console.log(await fill(page, step, sample()));
  const notebook = page.url();

  await openFirstCitation(page);
  await shoot(page, "notebook-desktop");
  await page.goto("/");
  await page.getByRole("link", { name: sample().title }).first().waitFor();
  await shoot(page, "uebersicht-desktop");

  const phone = await browser.newPage({
    ...session,
    // Maße und Touch wie am iPhone, gezeichnet wird mit Chromium.
    ...devices["iPhone 15"],
    storageState: await page.context().storageState(),
  });
  await phone.goto(notebook);
  await phone.getByRole("log", { name: "Verlauf" }).waitFor();
  await phone
    .getByRole("log", { name: "Verlauf" })
    .getByRole("article")
    .first()
    .scrollIntoViewIfNeeded();
  await shoot(phone, "chat-handy");
  await openFirstCitation(phone);
  await shoot(phone, "dokument-handy");
}

type Account = Awaited<ReturnType<typeof createUser>>;

mkdirSync(FOLDER, { recursive: true });
const user = await createUser();
const browser = await chromium.launch();
try {
  await takePictures(browser, user);
} finally {
  await browser.close();
  await step("Aufräumen", () => removeUser(user.id));
}
