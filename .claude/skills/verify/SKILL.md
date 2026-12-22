---
name: verify
description: Startet everlast-notebook lokal, meldet sich mit dem Testnutzer an und macht Bilder. Nutzen, um eine Änderung in der laufenden App auszuprobieren, bevor sie als fertig gilt.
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

- **`SEARCH_INDEX=fake`:** Jede Frage bekommt dieselbe Beispielantwort, nichts geht an Google, und kein Schlüssel ist nötig.
- **Port:** 3100 gehört den Browsertests. Jeder Worktree nimmt einen eigenen freien Port. Beende nur Server, die du selbst gestartet hast.
- **Supabase:** Alle Worktrees teilen sich eine. Kein `db reset` und kein `stop`, solange andere daran arbeiten.

## Benutzen und Bilder machen

Der Testnutzer steht in `scripts/seed.ts`, Beispiel-PDFs liegen in `scripts/demo/gaestemappe.pdf` und `tests/fixtures/`. Dieses Skript als `.mjs` außerhalb des Repos speichern und aus dem Repo heraus starten: `node <pfad>/bild.mjs`.

```js
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const { chromium } = createRequire(`${process.cwd()}/package.json`)("@playwright/test");
const { TEST_USER } = await import(pathToFileURL("scripts/seed.ts").href);

const browser = await chromium.launch();
for (const [name, width, height] of [["desktop", 1440, 900], ["375px", 375, 812]]) {
  const page = await browser.newPage({ viewport: { width, height }, baseURL: "http://localhost:3200" });
  // Ohne den Auftakt, sonst liegt er über dem ersten Bild.
  await page.addInitScript(() => sessionStorage.setItem("intro", "seen"));
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(TEST_USER.email);
  await page.getByLabel("Passwort").fill(TEST_USER.password);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL("/");
  await page.getByRole("button", { name: "Profil", exact: true }).waitFor();
  await page.waitForTimeout(1000); // Übergang und Schrift
  await page.screenshot({ path: `${process.env.OUT ?? "."}/uebersicht-${name}.png` });
}
await browser.close();
```

- **Eigene Beispieldaten:** `createNotebook` und `addPdf` aus `tests/e2e/` legen Notebooks und Dateien ohne Oberfläche an, ein Beispiel ist `scripts/landing/capture.ts`.
- **Viele Anmeldungen:** Nach zehn Fehlversuchen sperrt die App die IP für fünf Minuten. `extraHTTPHeaders: { "x-forwarded-for": "10.0.0.1" }` gibt dem Browser eine andere.
- **Bilder für einen PR:** ohne das Zeichen des Dev-Servers unten links (`nextjs-portal { display: none }`) oder gegen `pnpm build` und `pnpm start`.

## Worauf achten

Desktop (1440 × 900) und Handy (375 px), dazu leer, beim Laden und mit Fehler. Danach `scripts/check.sh`.
