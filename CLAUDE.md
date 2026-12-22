### Für Everlast-Prüfer

_Meine Arbeitsweise in allen Projekten steht in [`CLAUDE_GLOBAL.md`](CLAUDE_GLOBAL.md). Das ist eine Kopie meiner globalen `CLAUDE.md`, ohne Privates und nur für euch. Claude soll sie nicht lesen: Agenten bekommen das Original aus ihrer eigenen Konfiguration._

---

## Architektur

Fachbereiche liegen unter `src/modules/<fachbereich>/`. `scripts/check.sh` prüft die Grenzen, die Gründe stehen in `docs/decisions/003-architecture.md`.

| Ort | Aufgabe | Darf importieren |
| --- | --- | --- |
| `domain` | Regeln und Typen des Fachbereichs, reines TypeScript | nur die eigene `domain`, keine Pakete |
| `application` | Anwendungsfälle und Ports (Interfaces zu Datenbank, Storage, KI) | eigene `domain`, `application` aller Fachbereiche, keine Pakete |
| `infrastructure` | Adapter, die Ports mit Supabase oder Gemini umsetzen | alles außer `src/app` und `src/components`, von anderen Fachbereichen nur `application` |
| `src/components` | UI auf Base UI und Tailwind | alles außer `infrastructure` |
| `src/app` | Routen und Server Actions, wählt die Adapter aus | alles |

## Gut zu wissen

- Alle Worktrees teilen sich eine lokale Supabase (gleiche `project_id`, gleiche Ports). Meldet `supabase migration up` „Remote migration versions not found“, stammt eine Migration aus einem anderen Branch. `pnpm exec supabase db reset` baut die Datenbank aus dem aktuellen Branch neu auf und löscht dabei alle lokalen Daten.
- Änderungen an `supabase/config.jsonc` (zum Beispiel die abgeschaltete Registrierung) gelten erst nach `pnpm exec supabase stop` und `pnpm exec supabase start`. Die lokalen Daten bleiben dabei erhalten.
- Die Doku zur installierten Next.js-Version liegt unter `node_modules/next/dist/docs/`.
- Wer eine Story aus `tasks/prd-everlast-notebook.md` umsetzt, hakt im selben PR ihre erfüllten Kriterien ab. Ein Haken heißt: durch einen Test oder eine Prüfung belegt. Hat eine spätere Entscheidung ein Kriterium geändert, wird sein Text angepasst.
- Probleme und Entscheidungen, die man später erklären will, kommen im selben PR oben in `docs/logbuch.md`: Problem, Ursache, Lösung, Beleg. Kleinigkeiten nicht. Das Logbuch ist die Grundlage für README und Übergabe.
- TypeScript bleibt auf 6.0, bis `typescript-eslint` Version 7 unterstützt.
