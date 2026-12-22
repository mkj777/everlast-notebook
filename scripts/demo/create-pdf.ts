import { chromium } from "@playwright/test";
import { fileURLToPath } from "node:url";

// Erzeugt das Beispiel-PDF aus der HTML-Datei daneben: pnpm demo:pdf

const beside = (name: string) => new URL(name, import.meta.url);

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(beside("gaestemappe.html").href);
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({
    path: fileURLToPath(beside("gaestemappe.pdf")),
    preferCSSPageSize: true,
    printBackground: true,
  });
} finally {
  await browser.close();
}
