#!/usr/bin/env bash
# Der eine Prüfbefehl, lokal und in der CI. Endet beim ersten Fehler mit einem
# Exit-Code ungleich 0. Kein Schritt wird übersprungen, wenn ein Werkzeug fehlt.
# Einzige Ausnahme: Der Test der Fixer-Skripte läuft nicht unter Windows, nur in der CI.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
PATH="$PWD/node_modules/.bin:$PATH"

# Das Image enthält actionlint und shellcheck. Der Digest legt beide Versionen fest.
ACTIONLINT_IMAGE=rhysd/actionlint:1.7.12@sha256:b1934ee5f1c509618f2508e6eb47ee0d3520686341fec936f3b79331f9315667

step() { printf '\n==> %s\n' "$1"; }

step "Workflows (actionlint mit shellcheck)"
# MSYS_NO_PATHCONV: Git Bash unter Windows soll die Pfade im Container nicht umschreiben.
MSYS_NO_PATHCONV=1 docker run --rm -v "$PWD:/repo:ro" -w /repo "$ACTIONLINT_IMAGE" -color

step "Skripte des Review-Workflows"
bash .github/scripts/review.test.sh
case "$(uname -s)" in
  MINGW* | MSYS* | CYGWIN*)
    # Der Test legt Dateien an, deren Namen Windows nicht erlaubt (Anführungszeichen, Zeilenumbruch).
    echo "NICHT GELAUFEN: .github/scripts/fixer.test.sh läuft nicht unter Windows. Die CI führt ihn unter Linux aus."
    ;;
  *) bash .github/scripts/fixer.test.sh ;;
esac

step "Lint und Formatierung (ESLint, Prettier)"
eslint . --max-warnings 0
prettier --check .

step "Schichtgrenzen (dependency-cruiser)"
depcruise src

step "Typecheck"
next typegen
tsc --noEmit

step "Typecheck des Messskripts (scripts/eval)"
# Eigenes Paket mit eigenem Lockfile: Die App braucht dessen Abhängigkeiten nicht.
# Nur die Typen werden geprüft. Die Messung selbst ruft die echte Gemini API auf und läuft hier nicht.
npm ci --prefix scripts/eval --no-audit --no-fund
npm run typecheck --prefix scripts/eval

step "Lokale Supabase mit allen Migrationen"
# Die Ausgabe enthält Schlüssel, wenn auch nur die lokalen. Fehler stehen auf stderr.
supabase start >/dev/null
supabase migration up
supabase_env=$(supabase status -o env \
  --override-name api.url=NEXT_PUBLIC_SUPABASE_URL \
  --override-name auth.publishable_key=NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY \
  --override-name auth.secret_key=SUPABASE_SECRET_KEY)
set -a
eval "$supabase_env"
set +a

step "Testnutzer anlegen"
node scripts/seed.ts

step "Unit- und Integrationstests (Vitest)"
vitest run

step "Build, danach Suche nach Geheimnissen im Client-Bundle"
# Der Platzhalter steht für den echten Schlüssel. Taucht er im Bundle auf, schlägt der Build fehl.
GEMINI_API_KEY=platzhalter-fuer-die-suche-im-bundle pnpm build

step "Tests im Browser (Playwright)"
playwright test

step "Alles grün"
