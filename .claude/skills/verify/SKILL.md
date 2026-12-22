---
name: verify
description: Startet everlast-notebook lokal, meldet sich mit dem Testnutzer an, lädt ein PDF hoch, stellt eine Frage und macht Bilder. Nutzen, um eine Änderung in der laufenden App auszuprobieren, bevor sie als fertig gilt.
---

# Änderung in der laufenden App ausprobieren

Alles läuft in Git Bash, vom Hauptordner des Repos oder Worktrees aus. Docker muss laufen.

## Starten

```bash
pnpm install
pnpm exec supabase start >/dev/null   # läuft sie schon, passiert nichts
eval "$(pnpm exec supabase status -o env \
  --override-name api.url=NEXT_PUBLIC_SUPABASE_URL \
  --override-name auth.publishable_key=NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY \
  --override-name auth.secret_key=SUPABASE_SECRET_KEY 2>/dev/null | sed 's/^/export /')"
node scripts/seed.ts                  # Testnutzer, darf es schon geben
SEARCH_INDEX=fake pnpm exec next dev --port 3200   # im Hintergrund starten
```

- **`SEARCH_INDEX=fake`:** Fast jede Frage bekommt dieselbe Beispielantwort, nichts geht an Google, und kein Schlüssel ist nötig.
- **Port:** 3100 gehört den Browsertests. Jeder Worktree nimmt einen eigenen freien Port. Beende nur Server, die du selbst gestartet hast.
- **Supabase:** Alle Worktrees teilen sich eine. Kein `db reset` und kein `stop`, solange andere daran arbeiten.

## Benutzen und Bilder machen

Der Testnutzer steht in `scripts/seed.ts`, Beispiel-PDFs liegen in `scripts/demo/gaestemappe.pdf` und `tests/fixtures/` (unter `upload/` auch kaputte). Dieses Skript als `.mjs` außerhalb des Repos speichern und aus dem Repo heraus starten: `OUT=<ordner> node <pfad>/bild.mjs`. Es meldet sich an, lädt ein PDF hoch, stellt eine Frage, öffnet das Zitat, macht Bilder und löscht sein Notebook wieder. Bricht es ab, bleibt das Notebook beim Testnutzer liegen: von Hand löschen. Fehlt Chromium: `pnpm exec playwright install chromium`.

```js
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const { chromium } = createRequire(`${process.cwd()}/package.json`)("@playwright/test");
const { TEST_USER } = await import(pathToFileURL("scripts/seed.ts").href);

const browser = await chromium.launch();
for (const [name, width, height] of [["desktop", 1440, 900], ["375px", 375, 812]]) {
  const page = await browser.newPage({
    viewport: { width, height },
    baseURL: "http://localhost:3200",
    // Pro IP sind zehn Anmeldungen in fünf Minuten erlaubt, auch erfolgreiche zählen.
    extraHTTPHeaders: { "x-forwarded-for": `10.0.${Date.now() % 250}.1` },
  });
  page.on("console", (message) => message.type() === "error" && console.log(name, message.text()));
  const picture = async (view) => {
    await page.waitForTimeout(1000); // Übergang und Schrift
    await page.screenshot({ path: `${process.env.OUT ?? "."}/${view}-${name}.png` });
  };
  // Ohne den Auftakt, sonst liegt er über dem ersten Bild.
  await page.addInitScript(() => sessionStorage.setItem("intro", "seen"));
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(TEST_USER.email);
  await page.getByLabel("Passwort").fill(TEST_USER.password);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL("/");

  await page.getByRole("button", { name: "Neues Notebook" }).click();
  await page.waitForURL("/notebooks/*");
  await page.locator('input[type="file"]').setInputFiles("scripts/demo/gaestemappe.pdf");
  await page.getByRole("button", { name: /6 Seiten/ }).waitFor();
  if (width < 768) await page.getByRole("tab", { name: "Chat" }).click();
  await page.getByRole("textbox", { name: "Frage" }).fill("Kann ich etwas zurückgeben?");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Zitat 1" }).first().waitFor();
  await picture("antwort");
  await page.getByRole("button", { name: "Zitat 1" }).first().click();
  await picture("dokument");

  await page.goto("/");
  await page.getByRole("button", { name: "Optionen für Das Ferienhaus am See" }).first().waitFor();
  await picture("uebersicht");
  await page.getByRole("button", { name: "Optionen für Das Ferienhaus am See" }).first().click();
  await page.getByRole("menuitem", { name: "Löschen" }).click();
  await page.getByRole("button", { name: "Notebook löschen" }).click();
  await page.getByText("Notebook gelöscht").waitFor();
}
await browser.close();
```

- **Eigene Beispieldaten:** `createNotebook`, `addPdf` und `addAnswer` aus `tests/e2e/` legen Notebooks, Dateien und Antworten ohne Oberfläche an, ein Beispiel ist `scripts/landing/capture.ts`.
- **Bilder für einen PR:** ohne das Zeichen des Dev-Servers unten links (`nextjs-portal { display: none }`) oder gegen `pnpm build` und `pnpm start`.

## Ohne echte KI

Mit `SEARCH_INDEX=fake` wählt ein Wort in der Frage den Ausgang: „Mindestlohn“ findet nichts, „überlastet“ scheitert einmal, „Guthaben“ immer, „langsam“ dauert drei Sekunden (`fake-answer-model.ts`). Nicht ausprobieren lässt sich so:

- ob Antworten, Zusammenfassungen und Titel gut sind und ob die Suche die richtige Stelle findet
- die Markierung im PDF: Das Beispielzitat steht in keiner Datei, das Dokument meldet deshalb „Ließ sich nicht markieren“. Eine echte Markierung zeigen `tests/e2e/document.spec.ts` und `scripts/landing/capture.ts`

Dafür braucht der Server `GEMINI_API_KEY` und startet ohne `SEARCH_INDEX`. Jede Frage kostet dann rund 0,3 Cent. Den Schlüssel nie ausgeben oder einchecken.

## Worauf achten

Desktop (1440 × 900) und Handy (375 px), dazu leer, beim Laden und mit Fehler. Danach `scripts/check.sh`.
