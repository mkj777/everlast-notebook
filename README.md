# everlast-notebook

Ein kleiner NotebookLM-Klon: PDFs in Notebooks hochladen, Fragen stellen, Antworten mit Zitaten bekommen, die direkt an die Stelle in der Quelle springen.

Im Aufbau. Was geplant ist, steht im [PRD](tasks/prd-everlast-notebook.md), die Architektur in [ADR 003](docs/decisions/003-architecture.md), die Gestaltung im [Design-System](docs/design-system.md) und in den [Design-Tokens](docs/design-tokens.md).

## Lokal starten

Voraussetzungen: Node.js 24, [pnpm](https://pnpm.io/installation) und ein laufendes Docker. Unter Windows laufen die Befehle in Git Bash.

```bash
pnpm install
pnpm exec playwright install chromium
pnpm exec supabase start
cp .env.example .env.local   # Werte aus: pnpm exec supabase status
pnpm seed                    # legt den Testnutzer an
pnpm dev
```

Anmelden geht lokal mit `test@example.com` und `nur-lokal-nie-im-deployment`. Dieses Passwort steht öffentlich im Repo und gilt deshalb nie für ein Deployment. Das Skript weigert sich, den Nutzer in einer anderen als der lokalen Supabase anzulegen.

Hochgeladene PDFs und ihre Abschnitte für die Suche liegen in Supabase, bis man sie entfernt. An Google geht nur Text: beim Hochladen für die Vektoren und die Zusammenfassung, bei einer Frage die passenden Abschnitte. Wer keinen Gemini-Schlüssel hat, startet mit `SEARCH_INDEX=fake pnpm dev`. Dann gibt es Beispielvektoren, jede Frage bekommt dieselbe Beispielantwort, und nichts geht an Google.

Eine Registrierung gibt es nicht. Konten legt der Betreiber an.

Alle Design-Tokens und Basis-Komponenten zeigt nach dem Anmelden <http://localhost:3000/dev/tokens>, nur in der Entwicklung.

## Deployment

Die App läuft unter <https://notebook.maximiliankielholz.de>, Supabase im Gratis-Tarif, Vercel im Pro-Tarif, Gemini mit Abrechnung.

| Was | Wo |
| --- | --- |
| App und Funktionen | Vercel, Region Frankfurt (`vercel.json`). Jeder Merge auf `main` geht live. |
| Datenbank, Anmeldung, Dateien, Suche | Supabase, Region Frankfurt. Wie gesucht wird und wie gut, steht in [ADR 001](docs/decisions/001-retrieval.md) |
| Antworten und Embeddings | Google Gemini API, Tier 1 ([ADR 002](docs/decisions/002-llm-provider.md)) |

In Vercel sind die vier Variablen aus [`.env.example`](.env.example) gesetzt, nur für Production:

| Variable | Sichtbar |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | auch im Browser |
| `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY` | nur auf dem Server, in Vercel als „Sensitive“ |

Previews von Pull Requests gibt es nicht (`vercel.json`): Ohne Variablen und Zugang zur echten Datenbank zeigten sie nur einen Fehler, zählten aber zum Tageslimit von Vercel. Ob der Build klappt, prüft die CI. `pnpm build` bricht ab, wenn ein geheimer Schlüssel im Client-Bundle steht, auch auf Vercel.

**Migrationen** spielt die [GitHub-Integration von Supabase](https://supabase.com/docs/guides/deployment/branching/github-integration) beim Merge auf `main` ein, gleichzeitig mit dem Deployment auf Vercel. Für einen Moment kann deshalb alter Code auf die neue Datenbank treffen und neuer Code auf die alte. Eine Migration ergänzt also erst nur, Altes fällt in einem späteren PR weg. Neuer Code kommt kurz auch ohne sie zurecht, sonst wird die Migration vorher in einem eigenen PR gemergt. Eine angewendete Migration wird nicht mehr geändert, eine Korrektur ist eine neue Datei.

Ob in der Cloud etwas fehlt, zeigt dieser Befehl, nach einmal `pnpm exec supabase login`:

```bash
pnpm exec supabase db push --remote=axgaiypmujtjfumhmqfx --dry-run
```

**Limits beim Login:** In Supabase muss unter Authentication > Rate Limits „Enable IP address forwarding“ an sein. Sonst zählt Supabase alle Nutzer als eine IP, und ein Einzelner kann allen den Login sperren ([Audit 1](docs/security/audit-01-auth.md), Fund 1).

**Kein Pausieren:** Supabase pausiert Gratis-Projekte nach sieben Tagen mit wenig Aktivität. Ein Zeitplan in `vercel.json` fragt deshalb alle vier Stunden die Datenbank ab. Die Funktion dahinter hat auf Vercel keine öffentliche URL.

**Testzugang:** Zwei Befehle bedienen die laufende App wie ein Nutzer im Browser.

```bash
pnpm demo:fill   # legt das Beispiel-Notebook „Ferienhaus am See“ an
pnpm smoke       # Rauchtest: anmelden, PDF hochladen, Frage stellen, Zitat öffnen
```

Beide fragen nach Adresse, E-Mail und Passwort und zeigen davon nichts an, auch nicht in Fehlern. In Git Bash können sie die Eingabe nicht immer verstecken und brechen dann ab, PowerShell geht immer. Scheitert ein Schritt, steht da, welcher und warum, und der Befehl endet mit einem Fehlercode.

- `demo:fill` stellt die Beispielfragen dem echten Modell. Ein zweiter Lauf ergänzt nur, was fehlt. Liegen im Notebook eigene Dateien oder Fragen, die der Befehl nicht zuordnen kann, ändert er nichts.
- `smoke` arbeitet in einem eigenen Notebook und löscht es am Ende. Er läuft nicht in der CI, denn dort gibt es keine Zugangsdaten für die Live-App.
- Das PDF entsteht mit `pnpm demo:pdf` aus [`gaestemappe.html`](scripts/demo/gaestemappe.html). Wer es austauscht, passt die Fragen in [`sample.ts`](scripts/demo/sample.ts) an.

## Sicherheit

Die App wird vor der Abgabe gezielt auf Schwachstellen geprüft. Jeder Bericht nennt die Funde mit Schwere und Status, und auch, was in Ordnung war:

- [Audit 1: Login, Sessions und Zugriffsschutz](docs/security/audit-01-auth.md)
- [Audit 2: Uploads, Storage und PDF-Verarbeitung](docs/security/audit-02-uploads.md)
- [Audit 3: KI-Pfad, Abhängigkeiten und Deployment](docs/security/audit-03-ai-and-deployment.md)

## Prüfen

```bash
scripts/check.sh
```

Der Befehl startet bei Bedarf die lokale Supabase und prüft Workflows, Lint, Formatierung, Schichtgrenzen, Typen, Unit- und Integrationstests, den Build, das Client-Bundle auf geheime Schlüssel und die Tests im Browser. Die CI führt bei jedem PR denselben Befehl aus.

Drei Prüfungen laufen getrennt. Bekannte Schwachstellen in Abhängigkeiten sucht jeden Morgen der Workflow „Dependency Audit“. Prompt Injection und die Qualität der Antworten prüft man von Hand gegen das echte Gemini-Modell. Ein Lauf kostet rund 10 und rund 45 Cent:

```bash
node --env-file=.env.local node_modules/vitest/vitest.mjs run --config vitest.live.config.ts
pnpm measure
```

Der Test der Fixer-Skripte unter `.github/scripts/` braucht Dateinamen, die Windows nicht erlaubt. Unter Windows meldet der Befehl das und die CI führt den Test aus.

Jeder PR bekommt von selbst genau ein Review. Hat es Funde, behebt ein Fixer sie. Seine Änderungen laufen vor dem Push durch `scripts/check.sh`, reine Änderungen an der Doku nur durch den Abgleich der Design-Tokens. Schlägt das fehl, bessert er einmal nach, danach wird nichts gepusht. Ein weiteres Review startet das Label `review-again` am PR. Fällt ein Review aus, steht der Grund als Kommentar im PR.

actionlint und shellcheck für die Workflows kommen aus einem Docker-Image mit fester Version. Sie müssen nicht installiert werden. Ohne Docker schlägt der Check fehl.
