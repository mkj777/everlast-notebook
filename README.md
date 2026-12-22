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

Hochgeladene PDFs liegen in Supabase Storage und in einem Store von Gemini File Search, bis man sie entfernt. Wer keinen Gemini-Schlüssel hat, startet mit `SEARCH_INDEX=fake pnpm dev`. Der Suchindex liegt dann im Arbeitsspeicher, und nichts geht an Google.

Eine Registrierung gibt es nicht. Konten legt der Betreiber an.

Alle Design-Tokens und Basis-Komponenten zeigt nach dem Anmelden <http://localhost:3000/dev/tokens>, nur in der Entwicklung.

## Prüfen

```bash
scripts/check.sh
```

Der Befehl startet bei Bedarf die lokale Supabase und prüft Workflows, Lint, Formatierung, Schichtgrenzen, Typen (auch die des Messskripts in `scripts/eval`), Unit- und Integrationstests, den Build und die Tests im Browser. Die CI führt bei jedem PR denselben Befehl aus.

Der Test der Fixer-Skripte unter `.github/scripts/` braucht Dateinamen, die Windows nicht erlaubt. Unter Windows meldet der Befehl das und die CI führt den Test aus.

actionlint und shellcheck für die Workflows kommen aus einem Docker-Image mit fester Version. Sie müssen nicht installiert werden. Ohne Docker schlägt der Check fehl.
