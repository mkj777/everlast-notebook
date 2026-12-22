import { chromium } from "@playwright/test";
import { fileURLToPath, pathToFileURL } from "node:url";

// Erzeugt das Beispiel-PDF aus der HTML-Datei daneben: pnpm demo:pdf
// Für eine andere HTML-Datei: pnpm demo:pdf tests/fixtures/retrieval/rechnung.html

const source = process.argv[2]
  ? pathToFileURL(process.argv[2])
  : new URL("gaestemappe.html", import.meta.url);

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(source.href);
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({
    path: fileURLToPath(source).replace(/\.html$/, ".pdf"),
    preferCSSPageSize: true,
    printBackground: true,
  });
} finally {
  await browser.close();
}
