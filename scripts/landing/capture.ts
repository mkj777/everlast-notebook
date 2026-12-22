import { writeFile } from "node:fs/promises";
import { expect } from "@playwright/test";
import { addAnswer, addPdf } from "../../tests/e2e/document-setup";
import { admin, createNotebook, test } from "../../tests/e2e/notebook";
import { readSample } from "../demo/sample";

// Nimmt das Bild der Landingpage neu auf: pnpm landing:image
// Läuft wie ein Browsertest gegen den fertigen Build und die lokale Supabase, mit einem eigenen Nutzer, den
// es danach löscht. Zu sehen sind nur die Beispieldateien aus dem Repo. Die Antwort steht hier fest, damit das
// Bild ohne Gemini entsteht.

const TARGET = "src/app/landing/app.webp";

test.use({
  // Ab 1200 px liegen Dateien, Chat und Dokument nebeneinander. Doppelte Auflösung für scharfe Displays.
  viewport: { width: 1280, height: 800 },
  deviceScaleFactor: 2,
  locale: "de-DE",
});

/** Eine Aussage der Antwort mit der Stelle, die sie belegt. */
const CLAIMS = [
  {
    text: "Ein Hund kostet 9 Euro pro Nacht.",
    page: 5,
    quote: "Ein Hund kostet 9 Euro pro Nacht.",
  },
  {
    text: "Bis zu zwei Hunde sind willkommen, meldet sie bei der Buchung an.",
    page: 4,
    quote: "Bis zu zwei Hunde sind willkommen.",
  },
  {
    text: "In die Schlafzimmer, in die Sauna und auf die Sofas dürfen sie nicht.",
    page: 4,
    quote:
      "Hunde dürfen nicht in die Schlafzimmer, nicht in die Sauna und nicht auf die Sofas.",
  },
];

test("Bild der Landingpage", async ({ page, context, user }) => {
  const sample = readSample();
  const notebookId = await createNotebook(user.id, sample.title);
  const files = [
    {
      path: "scripts/demo/gaestemappe.pdf",
      name: "Gästemappe",
      pages: 6,
      topic: "Anreise, Sauna, Hausordnung, Preise und Abreise",
    },
    {
      path: "tests/fixtures/retrieval/angebot.pdf",
      name: "Angebot",
      pages: 1,
      topic: "Ein Angebot mit Preisen und Fristen",
    },
  ];
  const ids: string[] = [];
  for (const { path, topic, ...file } of files) {
    const id = await addPdf(user.id, notebookId, path, file);
    await admin
      .from("summaries")
      .insert({ source_id: id, status: "ready", content: topic, topic })
      .throwOnError();
    ids.push(id);
  }
  const text = CLAIMS.map((claim) => claim.text).join(" ");
  await addAnswer(user.id, notebookId, sample.questions[0]!.text, {
    text,
    citations: CLAIMS.map((claim) => ({
      sourceId: ids[0]!,
      page: claim.page,
      quotedText: claim.quote,
      excerpt: claim.quote,
      positions: [text.indexOf(claim.text) + claim.text.length],
    })),
  });

  await page.goto(`/notebooks/${notebookId}`);
  await page.getByRole("button", { name: "Zitat 1" }).first().click();
  const viewer = page.getByRole("region", { name: "Dokument", exact: true });
  await expect(viewer.locator("[data-current]").first()).toBeInViewport();
  // Weder Fokus noch Maus gehören ins Bild.
  await page.mouse.move(0, 0);
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.waitForLoadState("networkidle");
  const png = await page.screenshot({ animations: "disabled" });

  // Der Browser rechnet das Bild in WebP um. Auf einer leeren Seite, denn die CSP der App lässt `data:` nicht zu.
  const blank = await context.newPage();
  const webp = await blank.evaluate(
    async (source) => {
      const image = new Image();
      image.src = source;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      canvas.getContext("2d")!.drawImage(image, 0, 0);
      return canvas.toDataURL("image/webp", 0.85);
    },
    `data:image/png;base64,${png.toString("base64")}`,
  );
  await writeFile(TARGET, Buffer.from(webp.split(",")[1]!, "base64"));
});
