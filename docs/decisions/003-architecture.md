# 003: Fachbereiche mit drei Schichten, geprüft durch dependency-cruiser

- **Status:** angenommen
- **Datum:** 2026-12-21

## Kontext

Die Fachlogik soll ohne Next.js, Datenbank und Netz testbar sein, und Supabase und Gemini sollen austauschbar bleiben (PRD, Abschnitt 7). Fast jeder PR kommt von einem Agenten. Eine Grenze, die nur in der Doku steht, hält deshalb nicht. Ein Befehl muss sie prüfen.

## Entscheidung

**Struktur.** Jeder Fachbereich (`notebooks`, `sources`, `retrieval`, `conversation`, `identity`) liegt unter `src/modules/` und hat drei Schichten. `src/app` ist die äußere Schicht und der einzige Ort, der Adapter auswählt und in die Anwendungsfälle steckt.

```mermaid
flowchart LR
  app["src/app<br>Routen, Server Actions"] --> application
  app --> infrastructure
  app --> components["src/components<br>UI auf Base UI"]
  subgraph modul["src/modules/&lt;fachbereich&gt;"]
    infrastructure["infrastructure<br>Adapter: Supabase, Gemini"] -->|setzt Ports um| application
    application["application<br>Anwendungsfälle, Ports"] --> domain["domain<br>reines TypeScript"]
    infrastructure --> domain
  end
```

**Erlaubnisliste statt Verbotsliste.** `domain` und `application` dürfen kein Paket importieren, auch keinen Typ daraus. Eine Verbotsliste mit `next`, `react` und `@supabase/*` ließe jedes neue Paket durch, bis jemand die Liste ergänzt. Validierung mit zod gehört an den Rand, also in `src/app` oder in einen Adapter.

**dependency-cruiser statt ESLint.** `no-restricted-imports` vergleicht nur den Text eines Imports. Relative Pfade, der Alias `@/` und ein Fachbereich, der in einen anderen greift, brauchen dort viele Muster. dependency-cruiser löst jeden Import zur Datei auf, prüft Pfade und findet nebenbei Zyklen. Die Regeln stehen in `.dependency-cruiser.mjs`.

## Folgen

- Ein Fachbereich nutzt einen anderen nur über dessen `application`.
- Braucht die Fachschicht doch einmal ein Paket oder gemeinsamen Code, ändert man die Regel sichtbar im PR.
- `tests/architecture/layers.test.ts` schickt absichtlich falsche Importe durch dieselbe Konfiguration. Greift eine Regel nicht mehr, wird der Test rot.
