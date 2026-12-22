# everlast-notebook

[![CI](https://github.com/mkj777/everlast-notebook/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/mkj777/everlast-notebook/actions/workflows/ci.yml?query=branch%3Amain)

Ein kleiner NotebookLM: PDFs hochladen, Fragen dazu stellen und Antworten bekommen, deren Zitate direkt an die Stelle im PDF springen.

**[Zur App](https://notebook.maximiliankielholz.de)** · [Wortlaut der Aufgabe](docs/testaufgabe.md) · [Logbuch: was schiefging und warum](docs/logbuch.md)

<!-- LOOM: Sobald es das Video gibt, in der Zeile darüber hinter „Zur App“ verlinken. -->

![Am Desktop: links die Datei, in der Mitte die Antwort, rechts die markierte Stelle im PDF](docs/images/notebook-desktop.png)

<img src="docs/images/chat-handy.png" width="260" alt="Am Handy: Antwort mit Zitaten"> <img src="docs/images/dokument-handy.png" width="260" alt="Am Handy: die markierte Stelle im PDF">

<details>
<summary>Die Übersicht</summary>

![Die Übersicht: jedes Notebook mit der ersten Seite seiner Datei](docs/images/uebersicht-desktop.png)

</details>

- **Was sie kann:** Notebooks mit bis zu 30 PDFs, eine Zusammenfassung jeder Datei, Fragen und Folgefragen mit geprüften Zitaten, Login, auch am Handy. Steht etwas nicht in den Dateien, sagt sie das.
- **Womit:** TypeScript, Next.js, Supabase, Google Gemini, Vercel.
- **Wie gebaut:** Claude-Code-Agenten setzen je ein Issue um. Ich gebe Ziel und Umfang vor, sehe mir jeden Entwurf an, entscheide und merge. Jeder PR läuft durch dieselbe Prüfung.

Den Testzugang bekommen die Prüfer von mir direkt. Eine Registrierung gibt es nicht, ohne Anmeldung zeigt die App nur eine Landingpage. In der App liegt schon das Notebook „Ferienhaus am See“ zum Ausprobieren.

## Inhalt

- [Für Prüfer: die Anforderungen](#für-prüfer-die-anforderungen)
- [Arbeitsweise mit KI-Agenten](#arbeitsweise-mit-ki-agenten)
- [Probleme und wie sie gelöst wurden](#probleme-und-wie-sie-gelöst-wurden)
- [Kennzahlen](#kennzahlen)
- [Architektur](#architektur)
- [Werkzeugwahl](#werkzeugwahl)
- [Sicherheit](#sicherheit)
- [Lokal starten](#lokal-starten)
- [Tests](#tests)
- [Deployment](#deployment)
- [Grenzen und nächste Schritte](#grenzen-und-nächste-schritte)

## Für Prüfer: die Anforderungen

| Aus der Aufgabe | So gelöst, mit Beleg |
| --- | --- |
| ✅ Notebooks anlegen, umbenennen, löschen | Die Übersicht zeigt jedes Notebook mit der ersten Seite seiner Dateien. Löschen entfernt auch Dateien und Verlauf.<br>[`notebooks.spec.ts`](tests/e2e/notebooks.spec.ts), [`overview.spec.ts`](tests/e2e/overview.spec.ts), [`covers.spec.ts`](tests/e2e/covers.spec.ts) |
| ✅ PDFs hochladen und verarbeiten | Auswählen oder hineinziehen, auch mehrere auf einmal. Die App prüft, teilt in Abschnitte, berechnet Vektoren und fasst zusammen.<br>[`upload.spec.ts`](tests/e2e/upload.spec.ts), [`process-source.ts`](src/modules/sources/application/process-source.ts) |
| ✅ Antworten mit Zitaten | Der Server prüft jedes Zitat. Ohne Zitat gibt es keine Antwort.<br>[`chat.spec.ts`](tests/e2e/chat.spec.ts), [`citations.ts`](src/modules/conversation/domain/citations.ts) |
| ✅ Vom Zitat zur Stelle | Das PDF öffnet sich auf der Seite, der Satz ist markiert.<br>[`document.spec.ts`](tests/e2e/document.spec.ts), [`locate-citation.ts`](src/modules/conversation/domain/locate-citation.ts) |
| ✅ Folgefragen | „Und was kostet das?“ versteht die App aus dem Verlauf.<br>[`chat.spec.ts`](tests/e2e/chat.spec.ts), [`context.ts`](src/modules/conversation/domain/context.ts) |
| ✅ Nach dem Neuladen ist alles da | Auch eine Antwort, die beim Neuladen noch läuft.<br>[`chat.spec.ts`](tests/e2e/chat.spec.ts) |
| ✅ Login, nur eigene Notebooks | Prüfung im Server und Row Level Security in der Datenbank.<br>[`data-isolation.test.ts`](tests/integration/data-isolation.test.ts), [`login.spec.ts`](tests/e2e/login.spec.ts) |
| ✅ Verständliche Fehler | Kaputt, ohne Text, mit Passwort, zu groß, keine passende Stelle, KI überlastet.<br>[`upload.spec.ts`](tests/e2e/upload.spec.ts), [`file-entry.ts`](src/app/notebooks/%5Bid%5D/file-entry.ts) |
| ✅ Am Handy benutzbar | Dateien, Chat und Dokument als eigene Ansichten, die Zurück-Geste funktioniert.<br>[`mobile.spec.ts`](tests/e2e/mobile.spec.ts) |

In der Aufgabe steht: „Was nicht in dieser Liste steht, erwarten wir nicht.“ Deshalb habe ich kurz vor der Abgabe weitere Dateitypen gestrichen ([#32](https://github.com/mkj777/everlast-notebook/issues/32)) und die Abschlussrunde gekürzt, auf einen Durchgang durch die App statt einer Optimierung ([#43](https://github.com/mkj777/everlast-notebook/issues/43)). Was trotzdem über die Liste hinausgeht und warum, steht mit allen Kriterien im [PRD](tasks/prd-everlast-notebook.md).

## Arbeitsweise mit KI-Agenten

Ich arbeite im Terminal mit [Claude Code](https://code.claude.com/docs/en/overview). Mehrere Agenten laufen gleichzeitig in [shellrunner](https://github.com/mkj777/shellrunner), einer App, die ich dafür gebaut habe. Jeder Agent hat seinen eigenen Branch und Worktree.

```mermaid
flowchart TB
  issue["Issue: Ziel, Warum, Fertig wenn"] --> agent["Ein Agent, eigener Branch,<br>PR als Entwurf"]
  agent --> check{"scripts/check.sh"}
  check -->|rot| agent
  check -->|grün| draft{"Ich sehe mir<br>den Entwurf an"}
  draft -->|passt noch nicht| agent
  draft -->|ready for review| review["Ein Review in der CI<br>Opus 5.6, kommentiert nur"]
  review -->|Funde| fixer["Ein Fixer, Sonnet 5.6<br>check.sh vor dem Push"]
  fixer --> merge["Ich entscheide und merge"]
  review -->|keine Funde| merge
  merge --> live["Live auf Vercel"]
```

- **Ziel vorgeben:** Am Anfang stand das [PRD](tasks/prd-everlast-notebook.md) mit prüfbaren Kriterien. Ein Issue nennt Ziel, Warum, was gleich bleiben muss und „Fertig, wenn“. Den Weg wählt der Agent.
- **Umfang schneiden:** Eine Story, ein Issue, ein PR. Was groß oder unsicher war, wurde vorher gemessen, zum Beispiel die Suche ([#5](https://github.com/mkj777/everlast-notebook/issues/5)).
- **Regeln festhalten:** [`CLAUDE.md`](CLAUDE.md) sagt den Agenten, was man im Code nicht sieht. [`CLAUDE_GLOBAL.md`](CLAUDE_GLOBAL.md) ist meine Arbeitsweise in allen Projekten, hier als Kopie ohne Privates.
- **Entscheidungen festhalten:** Technische stehen mit Gründen und Messwerten in [`docs/decisions`](docs/decisions), die Gestaltung im [Design-System](docs/design-system.md), Probleme im [Logbuch](docs/logbuch.md).

**Modell und Aufwand** stehen als Label am Issue:

| Aufgabe | Modell | Effort |
| --- | --- | --- |
| Bauen | Opus 5.6 | `medium`, bei schweren Aufgaben `high` |
| Gerüst, Architektur, große Umbauten | Opus 5.6 | `xhigh` |
| Review in der CI | Opus 5.6 | `high` |
| Fixer nach dem Review | Sonnet 5.6 | `medium` |
| Suchen, Logs lesen, zusammenfassen | Haiku 5.5 oder Sonnet 5.6 | |

**Wie ich Ergebnisse prüfe:**

- **Ein Befehl für alle:** [`scripts/check.sh`](scripts/check.sh) läuft beim Agenten, beim Fixer und in der CI. Er prüft auch, was sonst nur in der Doku stünde, etwa die Schichtgrenzen.
- **In der laufenden App:** Mit der Anleitung [`verify`](.claude/skills/verify/SKILL.md) startet jeder Agent die App, bedient seine Änderung und macht Bilder davon. Nach den Bildern beurteile ich den Entwurf.
- **Messen statt schätzen:** Jede Änderung an Suche oder Prompt läuft gegen feste Fragen mit bekannten Antworten ([ADR 001](docs/decisions/001-retrieval.md)).
- **Angreifen:** Drei Audits haben versucht, die App zu brechen ([Sicherheit](#sicherheit)).
- **Selbst ansehen und ausprobieren:** Kein Agent darf mergen. Beim Gegenlesen fiel zum Beispiel ein Fixer auf, der [nebenbei eine neue Regel einführte](docs/logbuch.md#ein-fixer-führte-nebenbei-eine-neue-regel-ein), beim Ausprobieren der Chat, der keine Meinung haben wollte.

<details>
<summary>Der Review-Ablauf im Einzelnen</summary>

- Sobald ich einen PR auf „ready for review“ stelle, startet genau ein Review. Ein weiteres startet das Label `review-again`. Am Anfang stellten die Agenten ihre PRs selbst um, inzwischen sehe ich mir zuerst das Ergebnis an.
- Der Fixer behebt die Funde. Seine Änderungen laufen vor dem Push durch `scripts/check.sh`, reine Änderungen an der Doku nur durch den Abgleich der Design-Tokens. Schlägt das fehl, bessert er einmal nach, danach wird nichts gepusht. Bis [PR #65](https://github.com/mkj777/everlast-notebook/pull/65) pushte er oft ungeprüft.
- Fällt ein Review aus, steht der Grund als Kommentar im PR.
- Das Modell läuft nie auf einem Runner, der das Token zum Pushen hat. Workflows und `CLAUDE.md` darf der Fixer nicht ändern.

Die Workflows liegen unter [`.github/workflows`](.github/workflows).

</details>

## Probleme und wie sie gelöst wurden

Fünf Beispiele, alle weiteren stehen im [Logbuch](docs/logbuch.md).

### Der Chat lehnte Meinungsfragen ab

Auf „Wie findest du die Testaufgabe?“ kam „Dazu steht nichts in deinen Dateien“. Der Prompt erlaubte nur, was wörtlich in den Quellen steht. Mehr Denkzeit und ein größeres Modell halfen nicht, also trennt der Prompt jetzt Tatsachen von Einschätzungen, und das Modell bekommt eine Zusammenfassung jeder Datei.

| Gemessen am 22.12.2026 | vorher | nachher |
| --- | --- | --- |
| Einschätzungen beantwortet | 2 von 26 | 23 von 26 |
| Fehlende Tatsachen abgelehnt | 12 von 12 | 12 von 12 |
| „Fass das kurz zusammen“ und Ähnliches, ohne und mit Zusammenfassung | 10 von 12 | 12 von 12 |

Manche Vergleiche bleiben ohne Antwort. Beleg: [ADR 001](docs/decisions/001-retrieval.md#einschätzung-meinung-und-rat-22122026-55), [#55](https://github.com/mkj777/everlast-notebook/issues/55), [#59](https://github.com/mkj777/everlast-notebook/issues/59)

### Erst die fertige Suche, dann eine eigene

Am ersten Tag reichte Gemini File Search, das war gemessen. Bei langen und bei vielen Dateien fehlten dann Belege, und einstellen ließ sich das nicht. Weil die Suche hinter einem Interface steckt, ließ sie sich austauschen: Abschnitte und Vektoren liegen jetzt in Postgres.

| Gemessen am 22.12.2026 | File Search | eigene Suche |
| --- | --- | --- |
| Alle nötigen Dateien belegt | 40 von 45 | 47 von 47 |
| davon eine Datei mit 300 Seiten | 1 von 3 | 3 von 3 |
| davon 20 Dateien | 7 von 10 | 11 von 11 |
| Kosten pro Frage | rund 0,2 Cent | 0,33 Cent |

Bei 3 bis 10 Dateien war File Search schon genauso gut. Die Messung lief mit den gewählten Einstellungen einmal. Beleg: [ADR 001](docs/decisions/001-retrieval.md#eigene-suche-22122026-63), [#63](https://github.com/mkj777/everlast-notebook/issues/63)

### Ein Unbekannter hätte allen den Login sperren können

Das erste Audit stellte es nach: Viele Anfragen mit erfundenen Cookies, und niemand konnte sich mehr anmelden. Supabase begrenzt Anmeldungen pro IP und sah für alle nur die unseres Servers. Jetzt gibt der Server die IP des Nutzers weiter. Beleg: [Audit 1, Fund 1](docs/security/audit-01-auth.md), [PR #48](https://github.com/mkj777/everlast-notebook/pull/48)

### Ein Halbsatz im Prompt kostete die Zitate

Mit „Schreibe ohne Markdown“ fehlte bei 3 von 13 Testfragen jedes Zitat, ohne den Satz bei keiner. Das Modell schreibt seitdem, wie es will, und die App räumt die Formatierung weg. Beleg: [ADR 001](docs/decisions/001-retrieval.md#nachgemessen-mit-dem-prompt-der-app-22122026-7), [PR #44](https://github.com/mkj777/everlast-notebook/pull/44)

### Der Schutz vor teuren PDFs brauchte mehrere Anläufe

Google rechnet nach Textmenge ab, und Text lässt sich in einem PDF stark packen: 20 MB konnten rechnerisch 4 bis 5 $ kosten. Die erste Grenze zählte nur sichtbaren Text, die zweite lehnte Karten und Pläne ab, und das letzte Schlupfloch schloss erst die eigene Suche. Beleg: [Audit 3, Fund 1](docs/security/audit-03-ai-and-deployment.md), [Logbuch](docs/logbuch.md)

## Kennzahlen

<!-- stats:start -->
**Stand: 22.12.2026, 18:34 Uhr**, erzeugt mit `pnpm stats --write`.

| Was | Wert | Quelle |
| --- | --- | --- |
| Zeitraum | 21.12.2026, 18:48 bis 22.12.2026, 18:34 | Git, erster Commit bis zur Messung |
| Zeit, in der mindestens ein Agent gearbeitet hat | 13,3 h | Transkripte |
| Arbeitszeit aller Agenten zusammen | 25,6 h, höchstens 6 zugleich | Transkripte |
| Sessions | 48, dazu 20 Subagenten | Transkripte |
| Issues | 32, davon 24 erledigt | GitHub |
| Pull Requests | 32 gemergt, 5 offen | GitHub |
| Commits auf `main` | 198 ohne Merges | Git |
| Automatische Reviews | 31 PRs, davon 8 ohne Fund | GitHub |
| Funde aus den Reviews | 42: 33 behob der Fixer, 9 nicht oder nur zum Teil, davon 7 in `.github/`, wo er nichts ändern darf | GitHub, Meldung des Fixers |
| Läufe in GitHub Actions | 198 mit zusammen 11,5 h | GitHub |
| Tests | 507 Unit- und Integrationstests, 112 im Browser | Vitest, Playwright |
| Umgerechnete Kosten der Agenten | 281 $: 262 $ lokal, 13 $ Reviews, 5 $ Fixer | Tokens mal Listenpreis, Logs der Reviews |

Tokens der lokalen Agenten nach Modell:

| Modell | Läufe | Eingabe | Ausgabe | Cache geschrieben | Cache gelesen | Kosten |
| --- | --- | --- | --- | --- | --- | --- |
| Opus 5.6 | 46 Sessions | 3.934 | 3,0 Mio. | 14,3 Mio. | 351,4 Mio. | 245 $ |
| Opus 5.5 | 3 Sessions | 474 | 0,2 Mio. | 0,4 Mio. | 38,7 Mio. | 15 $ |
| Sonnet 5.6 | 4 Subagenten | 42 | 18.285 | 0,6 Mio. | 1,2 Mio. | 2 $ |
| Haiku 5.5 | 16 Subagenten | 98 | 84.884 | 0,7 Mio. | 0,5 Mio. | 0,19 $ |
<!-- stats:end -->

<details>
<summary>Wie gemessen wurde, und was fehlt</summary>

[`scripts/stats`](scripts/stats) liest die Transkripte von Claude Code auf meinem Rechner und fragt GitHub ab. Aus den Transkripten kommen nur Zeitpunkte, Modelle und Token-Zahlen, ins Repo nur die Summen oben.

- **Nichts zählt doppelt.** Fortgesetzte Sessions kopieren ihren Verlauf, und mehrere Konfigurationsordner zeigen auf dieselben Dateien. Jeder Eintrag zählt nur einmal.
- **Arbeitszeit** ist die Zeit zwischen zwei Einträgen einer Session, solange höchstens zehn Minuten dazwischenliegen. Das ist die Zeit der Agenten. Meine eigene ist nicht gemessen.
- **Eingabe:** Agenten schicken bei jedem Schritt den ganzen Verlauf mit. Fast alles davon kommt aus dem Cache, deshalb ist die Spalte „Eingabe“ so klein.
- **Kosten** sind ein Rechenwert: Tokens mal [Listenpreis der API](https://platform.claude.com/docs/en/about-claude/pricing) vom 22.12.2026. Sie sind keine Rechnung.
- **„Behoben“** ist, was der Fixer selbst so meldet. Konnte er einen Teil nicht pushen, zählen alle Funde dieses Reviews als offen. Zwei PRs, die nur den Review-Workflow testeten, zählen bei den Reviews nicht mit, wohl aber bei den Kosten.
- **Es fehlen:** Gespräche in anderen Ordnern, etwa zur Planung, kleine Anfragen von Claude Code, die nicht im Transkript stehen, und Sessions in der Cloud, falls es welche gab. Die Tokens der Reviews stehen nicht im Log, nur ihre Kosten.

```bash
git fetch origin main
pnpm stats           # nur anzeigen
pnpm stats --write   # in dieses README schreiben
```

</details>

## Architektur

Fünf Fachbereiche mit je drei Schichten. Die Fachlogik kennt weder Next.js noch Supabase noch Gemini, deshalb laufen ihre Tests ohne Netz, und der Wechsel der Suche ließ die Regeln für Zitate unberührt.

```mermaid
flowchart TB
  app["src/app<br>Routen, Server Actions<br>wählt die Adapter"] --> application
  app --> components["src/components<br>UI"]
  app --> infrastructure
  subgraph modul["src/modules: notebooks, sources, retrieval, conversation, identity"]
    infrastructure["infrastructure<br>Supabase, Gemini, pdf.js"] -->|setzt Ports um| application
    application["application<br>Anwendungsfälle, Ports"] --> domain["domain<br>Regeln, reines TypeScript"]
    infrastructure --> domain
  end
```

`scripts/check.sh` prüft die Grenzen mit dependency-cruiser. Ein Test schickt absichtlich falsche Importe hindurch, damit auch die Prüfung geprüft ist.

**So entsteht eine Antwort:**

```mermaid
flowchart TB
  question["Frage und Verlauf"] --> vector["Vektor der Frage<br>Gemini Embeddings"]
  vector --> search["Passende Abschnitte<br>Postgres mit pgvector"]
  search --> model["Antwort mit Nummern<br>gemini-3.5-flash-lite"]
  model --> verify{"Gehört jede Nummer<br>zu einem Abschnitt?"}
  verify -->|ja| answer["Antwort mit Datei,<br>Seite und Textstelle"]
  verify -->|kein Zitat übrig| none["Dazu steht nichts<br>in deinen Dateien"]
```

Das Modell nennt nur Nummern. Datei und Seite kennt der Server, erfinden kann das Modell sie nicht.

| Entscheidung | Kurz |
| --- | --- |
| [001: Suche](docs/decisions/001-retrieval.md) | Erst Gemini File Search, nach der Messung eine eigene Suche |
| [002: KI-Anbieter](docs/decisions/002-llm-provider.md) | Google Gemini, ein kleines Modell reicht |
| [003: Schichten](docs/decisions/003-architecture.md) | Domain-Driven Design, vom Werkzeug geprüft |

## Werkzeugwahl

Übernommen, was es gut gibt. Selbst gebaut, wo die Aufgabe ihren Kern hat oder eine Messung dafür sprach.

| Übernommen | Warum |
| --- | --- |
| [Next.js](https://nextjs.org) | Oberfläche und Server in einem Projekt und in einer Sprache |
| [Supabase](https://supabase.com) | Login, Datenbank und Dateien mit denselben Zugriffsregeln. Einen Login baut man nicht selbst |
| [pgvector](https://github.com/pgvector/pgvector) | Vektoren neben den Daten, dieselbe Trennung der Nutzer, kein weiterer Dienst |
| [pdf.js](https://mozilla.github.io/pdf.js/) | Liest PDFs auf dem Server und zeigt sie im Browser |
| [Base UI](https://base-ui.com) mit [Tailwind](https://tailwindcss.com) | Dialoge und Menüs sind mit der Tastatur bedienbar, das Aussehen bleibt unseres |
| [Vitest](https://vitest.dev), [Playwright](https://playwright.dev), [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) | Tests und Schichtgrenzen in einem Befehl |

| Selbst gebaut | Warum |
| --- | --- |
| Suche: zerlegen, auswählen, nummerieren | Die fertige reichte bis zur Messung mit 20 Dateien und 300 Seiten |
| Prüfung und Markierung der Zitate | Der Kern der Aufgabe. Darauf muss man sich verlassen können |
| Prüfung der Uploads | Typ, Seiten und Textmenge hängen an unseren Grenzen und Kosten. Gelesen wird mit pdf.js |
| Limits für Fragen, Uploads und Login | Wenige Zeilen in der Datenbank, die auch bei gleichzeitigen Anfragen richtig zählen |
| Messung der Antworten (`scripts/eval`) | Sie benutzt den Code der App. Sonst mäße sie etwas anderes |

## Sicherheit

Drei gezielte Audits vor der Abgabe. Kein Weg führte an Daten eines anderen Nutzers oder an einen geheimen Schlüssel.

| Audit | Funde | behoben | zum Teil | akzeptiert |
| --- | --- | --- | --- | --- |
| [1: Login, Sessions, Zugriff](docs/security/audit-01-auth.md) | 9 | 3 | 0 | 6 |
| [2: Uploads, Storage, PDFs](docs/security/audit-02-uploads.md) | 7 | 3 | 1 | 3 |
| [3: KI, Abhängigkeiten, Deployment](docs/security/audit-03-ai-and-deployment.md) | 8 | 4 | 0 | 4 |

Kein Fund war schwer, drei waren mittel. Einer davon ist akzeptiert: Wer den Testzugang hat, kann das Ausgabenlimit bei Google aufbrauchen.

- **Fremde Daten:** Row Level Security auf jeder Tabelle, dazu eine Prüfung im Server. Tests greifen als zweiter Nutzer an.
- **Dateien:** Jedes PDF wird vor der Verarbeitung in einem eigenen Thread mit begrenztem Speicher geprüft. Skripte in PDFs laufen nicht.
- **Prompt Injection:** Anweisungen in einem PDF blieben in unseren letzten Tests ohne Wirkung. Einen vollständigen Schutz gibt es nicht. Das Modell hat aber keine Werkzeuge und kann nichts verschicken oder löschen.
- **Schlüssel:** Der Build bricht ab, wenn einer im Code für den Browser landet.

## Lokal starten

Voraussetzungen: Node.js 24, [pnpm](https://pnpm.io/installation) und ein laufendes Docker. Unter Windows laufen die Befehle in Git Bash. Ein Gemini-Schlüssel ist nicht nötig.

```bash
git clone https://github.com/mkj777/everlast-notebook.git
cd everlast-notebook
pnpm install
pnpm exec supabase start     # beim ersten Mal lädt Docker die Images

# Adresse und Schlüssel der lokalen Supabase nach .env.local
pnpm exec supabase status -o env \
  --override-name api.url=NEXT_PUBLIC_SUPABASE_URL \
  --override-name auth.publishable_key=NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY \
  --override-name auth.secret_key=SUPABASE_SECRET_KEY \
  | grep -E '^(NEXT_PUBLIC_SUPABASE_|SUPABASE_SECRET_)' > .env.local

pnpm seed                    # legt den Testnutzer an
SEARCH_INDEX=fake pnpm dev   # http://localhost:3000
```

Anmelden mit `test@example.com` und `nur-lokal-nie-im-deployment`. Dieses Passwort steht öffentlich im Repo und gilt nur lokal: `pnpm seed` weigert sich, den Nutzer woanders anzulegen.

Mit `SEARCH_INDEX=fake` bekommt jede Frage dieselbe Beispielantwort, und nichts geht an Google. Für echte Antworten kommt ein Schlüssel aus [AI Studio](https://aistudio.google.com/apikey) als `GEMINI_API_KEY=…` in die `.env.local`, danach reicht `pnpm dev`. Alle Variablen erklärt [`.env.example`](.env.example).

Design-Tokens und Komponenten zeigt nach dem Anmelden <http://localhost:3000/dev/tokens>.

## Tests

```bash
pnpm exec playwright install chromium   # einmal
scripts/check.sh
```

Der Befehl startet bei Bedarf die lokale Supabase und prüft Workflows, Lint, Formatierung, Schichtgrenzen, Typen, Unit- und Integrationstests, den Build, das Client-Bundle auf geheime Schlüssel und die Tests im Browser. Die CI führt bei jedem PR denselben Befehl aus. Er braucht keinen Gemini-Schlüssel.

<details>
<summary>Einzelne Tests, Messung der Antworten, Besonderheiten</summary>

```bash
pnpm exec vitest run src                   # nur Fachlogik und Komponenten, ohne Datenbank
pnpm exec playwright test chat.spec.ts     # eine Datei im Browser
```

Die Tests im Browser und in `tests/integration` brauchen die drei Supabase-Werte als Umgebungsvariablen, die Browsertests auch einen fertigen Build. `scripts/check.sh` erledigt beides.

Drei Prüfungen laufen getrennt. Bekannte Schwachstellen in Abhängigkeiten sucht jeden Morgen der Workflow „Dependency Audit“. Prompt Injection und die Qualität der Antworten prüft man von Hand gegen das echte Gemini-Modell. Ein Lauf kostet rund 10 und rund 45 Cent:

```bash
node --env-file=.env.local node_modules/vitest/vitest.mjs run --config vitest.live.config.ts
pnpm measure
```

- Der Test der Fixer-Skripte unter `.github/scripts/` braucht Dateinamen, die Windows nicht erlaubt. Unter Windows meldet der Befehl das, und die CI führt den Test aus.
- actionlint und shellcheck für die Workflows kommen aus einem Docker-Image mit fester Version. Ohne Docker schlägt der Check fehl.

</details>

## Deployment

Die App läuft unter <https://notebook.maximiliankielholz.de>, Supabase im Gratis-Tarif, Vercel im Pro-Tarif, Gemini mit Abrechnung.

| Was | Wo |
| --- | --- |
| App und Funktionen | Vercel, Region Frankfurt ([`vercel.json`](vercel.json)) |
| Datenbank, Anmeldung, Dateien, Suche | Supabase, Region Frankfurt |
| Antworten und Embeddings | Google Gemini API, mit Abrechnung ([ADR 002](docs/decisions/002-llm-provider.md)) |

<details>
<summary>Variablen, Migrationen, Betrieb</summary>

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

</details>

<details>
<summary>Beispieldaten und Rauchtest für die laufende App</summary>

Zwei Befehle bedienen die laufende App wie ein Nutzer im Browser.

```bash
pnpm demo:fill   # legt das Beispiel-Notebook „Ferienhaus am See“ an
pnpm smoke       # Rauchtest: anmelden, PDF hochladen, Frage stellen, Zitat öffnen
```

Beide fragen nach Adresse, E-Mail und Passwort und zeigen davon nichts an, auch nicht in Fehlern. In Git Bash können sie die Eingabe nicht immer verstecken und brechen dann ab, PowerShell geht immer. Scheitert ein Schritt, steht da, welcher und warum, und der Befehl endet mit einem Fehlercode.

- `demo:fill` stellt die Beispielfragen dem echten Modell. Ein zweiter Lauf ergänzt nur, was fehlt. Liegen im Notebook eigene Dateien oder Fragen, die der Befehl nicht zuordnen kann, ändert er nichts.
- `smoke` arbeitet in einem eigenen Notebook und löscht es am Ende. Er läuft nicht in der CI, denn dort gibt es keine Zugangsdaten für die Live-App.
- Das PDF entsteht mit `pnpm demo:pdf` aus [`gaestemappe.html`](scripts/demo/gaestemappe.html). Wer es austauscht, passt die Fragen in [`sample.ts`](scripts/demo/sample.ts) an.

</details>

## Grenzen und nächste Schritte

- **Nur PDFs mit Text.** Einen Scan lehnt die App mit einem Hinweis ab, Texterkennung (OCR) gibt es nicht. Markdown, Textdateien und Word sind ein möglicher nächster Schritt. Sie bräuchten eigene Anzeigen, eigene Prüfungen beim Hochladen und Zitate ohne Seitenzahl: viel Aufwand und neue Angriffsfläche für etwas, das die Aufgabe nicht verlangt ([#32](https://github.com/mkj777/everlast-notebook/issues/32)).
- **Größe:** 20 MB, 300 Seiten und 3 Millionen Zeichen pro PDF, 30 Dateien pro Notebook. So weit ist gemessen.
- **Antworten:** Jede ist belegt, aber nicht jede ist richtig. Manche Vergleiche bleiben ohne Antwort, und eine englische Frage zu einem deutschen PDF kann auf Deutsch beantwortet werden. Die Antwort erscheint am Stück, nicht Wort für Wort.
- **Markierte Stelle:** Das Modell nennt den Abschnitt, den Satz darin sucht die App über gemeinsame Wörter. Formuliert die Antwort ganz anders als die Datei, kann die Markierung danebenliegen. Datei, Seite und Abschnitt stimmen trotzdem ([#78](https://github.com/mkj777/everlast-notebook/issues/78)).
- **Limits:** 30 Fragen pro Minute und Konto, 100 für alle. Den Testzugang teilen sich mehrere Personen, sie sehen auch dieselben Notebooks.
- **Kosten:** Eine Frage kostet im Schnitt 0,33 Cent. Gegen Missbrauch hilft am Ende nur das Ausgabenlimit bei Google. Ist es erreicht, bleibt alles lesbar, aber Fragen und neue PDFs gehen nicht.
- **iPhone:** Die Tests am Handy laufen in Chrome. In der Engine von Safari wurde von Hand geprüft, die Tastatur von iOS lässt sich nicht nachstellen.

**Was an Google geht:** der Text der PDFs für die Vektoren und ein Auszug für die Zusammenfassung, bei einer Frage die passenden Abschnitte und der Verlauf. Die PDFs selbst bleiben in Supabase in Frankfurt. Google nutzt die Daten nach den [Bedingungen für bezahlte Dienste](https://ai.google.dev/gemini-api/terms) nicht zur Verbesserung seiner Produkte, speichert sie aber für begrenzte Zeit, um Missbrauch zu erkennen. Vertrauliche PDFs gehören trotzdem nicht in eine Testanwendung.
