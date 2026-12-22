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
pnpm dev
```

Alle Design-Tokens und Basis-Komponenten zeigt dann <http://localhost:3000/dev/tokens>, nur in der Entwicklung.

## Prüfen

```bash
scripts/check.sh
```

Der Befehl startet bei Bedarf die lokale Supabase und prüft Workflows, Lint, Formatierung, Schichtgrenzen, Typen (auch die des Messskripts in `scripts/eval`), Unit- und Integrationstests, den Build und einen Rauchtest im Browser. Die CI führt bei jedem PR denselben Befehl aus.

Der Test der Fixer-Skripte unter `.github/scripts/` braucht Dateinamen, die Windows nicht erlaubt. Unter Windows meldet der Befehl das und die CI führt den Test aus.

actionlint und shellcheck für die Workflows kommen aus einem Docker-Image mit fester Version. Sie müssen nicht installiert werden. Ohne Docker schlägt der Check fehl.
