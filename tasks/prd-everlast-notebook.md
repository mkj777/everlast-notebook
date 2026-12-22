# PRD: everlast-notebook

## 1. Überblick

everlast-notebook ist ein kleiner Klon von NotebookLM. Ein Nutzer legt Notebooks an und lädt PDFs als Quellen hoch. Danach stellt er Fragen zu diesen Quellen und bekommt Antworten mit Zitaten. Ein Klick auf ein Zitat springt an die passende Stelle im PDF. Jeder Nutzer sieht nur seine eigenen Notebooks. Alles bleibt nach dem Neuladen erhalten. Die App ist auch auf dem Handy benutzbar.

Das Projekt ist die Testaufgabe einer Bewerbung, der Wortlaut steht in [docs/testaufgabe.md](../docs/testaufgabe.md). Bewertet werden neben dem Funktionsumfang auch die Codequalität und die Tests. Ebenso zählen die Wahl der Werkzeuge (bewährte Bibliotheken oder selbst gebaut), die Sicherheit bei Login und Upload, die Dokumentation und die Architektur. Ein weiterer Punkt ist die Arbeit mit KI-Agenten, die man im Git-Verlauf nachvollziehen kann.

**Feste Entscheidungen**

| Bereich | Wahl |
| --- | --- |
| Sprache, Framework | TypeScript, Next.js (App Router). Die Fachlogik ist weitgehend reines TypeScript |
| Architektur | Domain-Driven Design: Fachbereiche mit einer Fachschicht ohne Framework-Imports, Ports zu Supabase und Gemini |
| UI | Base UI (headless) und Tailwind CSS v4, eigenes Design-System mit Tailwind-Design-Tokens |
| Datenbank, Dateien, Login | Supabase (Hobby): Postgres, Storage, Auth |
| Hosting | Vercel (seit dem 22.12.2026 Pro, vorher Hobby) |
| KI | Google Gemini API mit `gemini-3.5-flash-lite`, seit dem 22.12.2026 mit Abrechnung (Tier 1), siehe `docs/decisions/002-llm-provider.md` |
| Suche in den Quellen | Eigene Suche mit pgvector in Supabase und Embeddings von Gemini, bis 30 Dateien pro Notebook (US-024). Bis zum 22.12.2026 war es Gemini File Search (US-010). Siehe `docs/decisions/001-retrieval.md` |

## 2. Ziele

- Alle Pflichtfunktionen der Aufgabe sind umgesetzt und im Deployment benutzbar.
- Jede Behauptung in einer Antwort ist durch ein Zitat auf eine echte Stelle in einer Quelle gedeckt. Gibt es keine passende Stelle, sagt die App das, statt zu raten.
- Nutzer A kann die Daten von Nutzer B weder sehen noch ändern. Das wird zweifach durchgesetzt: durch Row Level Security in der Datenbank und durch Prüfungen im Servercode. Tests belegen es.
- Ein einziger Befehl, `scripts/check.sh`, prüft Lint, Typen und Tests. Die CI ruft denselben Befehl auf.
- Das README erklärt, wie man das Projekt lokal startet und die Tests ausführt.
- Der Git-Verlauf besteht aus nachvollziehbaren Commits und PRs, je einer pro Story.

## 3. User Stories

### US-001: Projektgerüst und Prüfbefehl
**Beschreibung:** Als Entwickler brauche ich ein lauffähiges Gerüst mit einem einzigen Prüfbefehl. So können Agenten und CI jede Änderung gleich prüfen.

**Akzeptanzkriterien:**
- [x] Next.js mit TypeScript (strict), ESLint und Prettier sind eingerichtet
- [x] Vitest ist für Unit-Tests eingerichtet, Playwright für E2E-Tests
- [x] `scripts/check.sh` führt Lint, Typecheck und Tests aus und endet bei einem Fehler mit einem Exit-Code ungleich 0
- [x] `scripts/check.sh` prüft auch die Workflows unter `.github/workflows/` mit actionlint (mit shellcheck)
- [x] Die GitHub Actions CI ruft `scripts/check.sh` bei jedem PR auf
- [x] Die lokale Entwicklung läuft gegen eine lokale Supabase (`supabase start`, Docker). Migrationen liegen unter `supabase/migrations/`
- [x] Eine `CLAUDE.md` enthält, was man im Code nicht sieht
- [x] Eine `.env.example` listet alle nötigen Variablen ohne Werte
- [x] Die Ordnerstruktur folgt Domain-Driven Design (siehe 7.). Eine Regel in `scripts/check.sh` verbietet der Fachschicht Imports aus Framework und Infrastruktur
- [x] Tailwind CSS v4 und Base UI sind eingerichtet

### US-002: Registrieren, Einloggen, Ausloggen
**Beschreibung:** Als Nutzer möchte ich mich mit E-Mail und Passwort einloggen, damit nur ich meine Notebooks sehe.

**Akzeptanzkriterien:**
- [x] Login mit E-Mail und Passwort läuft über Supabase Auth mit `@supabase/ssr`. Die Session liegt in httpOnly-Cookies
- [x] Ohne Login zeigt `/` die Landingpage, alle anderen Seiten leiten auf `/login` um, und alle API-Routen antworten mit 401
- [x] Ein falsches Passwort führt zu einer verständlichen Meldung, die nicht verrät, ob die E-Mail existiert
- [x] Nach dem Logout ist die Session ungültig, und der Zurück-Button zeigt keine geschützten Daten
- [x] Es gibt keine offene Registrierung (Frage 9.3), auch nicht über die Auth-API. Der Testzugang funktioniert
- [x] Typecheck und Lint sind grün
- [x] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-003: Datenmodell und Zugriffsschutz
**Beschreibung:** Als Entwickler brauche ich Tabellen mit Row Level Security, damit Daten auch bei einem Fehler im Code nicht zu fremden Nutzern gelangen.

**Akzeptanzkriterien:**
- [x] Die Tabellen `notebooks`, `sources` und `messages` sind per Migration angelegt (Felder siehe 7.)
- [x] RLS ist auf allen Tabellen aktiv. Jede Policy prüft `user_id = auth.uid()`
- [x] Der Storage-Bucket `sources` ist privat. Die Storage-Policies erlauben nur Pfade unter `{auth.uid()}/…`
- [x] Löschen kaskadiert: Mit einem Notebook verschwinden seine Quellen und Nachrichten
- [x] Ein Test belegt: Nutzer B bekommt beim Lesen, Ändern und Löschen der Daten von Nutzer A nichts zurück bzw. einen Fehler. Das gilt für Tabellen und Storage
- [x] Typecheck ist grün

### US-004: Notebook anlegen
**Beschreibung:** Als Nutzer möchte ich ein Notebook anlegen, um Quellen zu einem Thema zu sammeln.

**Akzeptanzkriterien:**
- [x] Die Startseite zeigt die eigenen Notebooks, die zuletzt benutzten zuerst (umbenannt, eine Datei hinzugefügt oder gefragt), mit Titel, Anzahl der Quellen und Datum der letzten Benutzung
- [x] „Neues Notebook“ legt ein Notebook mit dem Titel „Unbenanntes Notebook“ an und öffnet es
- [x] Ohne Notebooks zeigt die Startseite einen Leerzustand mit einem Hinweis auf den ersten Schritt
- [x] Typecheck und Lint sind grün
- [x] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-005: Notebook umbenennen
**Beschreibung:** Als Nutzer möchte ich ein Notebook umbenennen, damit ich es wiederfinde.

**Akzeptanzkriterien:**
- [x] Der Titel lässt sich in der Liste und im Notebook bearbeiten. Enter oder Verlassen des Felds speichert, Escape bricht ab
- [x] Ein leerer Titel oder einer mit mehr als 120 Zeichen wird abgelehnt, mit einer Meldung am Feld
- [x] Der neue Titel bleibt nach dem Neuladen erhalten
- [x] Typecheck und Lint sind grün
- [x] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-006: Notebook löschen
**Beschreibung:** Als Nutzer möchte ich ein Notebook löschen, wenn ich es nicht mehr brauche.

**Akzeptanzkriterien:**
- [x] Vor dem Löschen erscheint ein Bestätigungsdialog. Er nennt den Titel und die Zahl der Quellen
- [x] Gelöscht werden das Notebook, seine Datenbankzeilen, die Abschnitte für die Suche und die PDF-Dateien im Storage. Hat es noch einen alten File-Search-Store bei Google, verschwindet auch der
- [x] Danach führt die App auf die Notebook-Liste zurück. Der alte Link zeigt „Dieses Notebook gibt es nicht“
- [x] Typecheck und Lint sind grün
- [x] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-007: PDF hochladen
**Beschreibung:** Als Nutzer möchte ich PDFs in ein Notebook hochladen, damit ich Fragen dazu stellen kann.

**Akzeptanzkriterien:**
- [x] Upload per Dateiauswahl und per Drag-and-drop. Mehrere Dateien auf einmal sind möglich
- [x] Die Datei geht direkt vom Browser in Supabase Storage, über eine signierte Upload-URL. Sie läuft nicht durch eine Vercel-Funktion, denn deren Limit liegt bei 4,5 MB pro Request
- [x] Der Server vergibt den Speicherpfad selbst (`{user_id}/{notebook_id}/{source_id}.pdf`). Der Dateiname des Nutzers landet nur als angezeigter Name in der Datenbank
- [x] Jede Quelle zeigt ihren Status: hochladen → verarbeiten → bereit oder fehlgeschlagen. Statt „bereit“ stehen dort Format und Seitenzahl (`docs/design-system.md`)
- [x] Eine Quelle lässt sich einzeln löschen, mit allen ihren Abschnitten
- [x] Typecheck und Lint sind grün
- [x] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-008: PDF verarbeiten
**Beschreibung:** Als Nutzer möchte ich, dass ein hochgeladenes PDF so aufbereitet wird, dass Fragen dazu beantwortet werden können.

**Akzeptanzkriterien:**
- [x] Der Server prüft die Datei selbst. Die Magic Bytes müssen `%PDF-` lauten, Größe und Seitenzahl müssen unter den Limits liegen. Dem MIME-Typ und der Endung vom Client wird nicht vertraut
- [x] Der Server prüft mit pdf.js, ob das PDF lesbaren Text hat. Ein Scan ohne Text wird abgelehnt, weil Zitate und Hervorhebung Text brauchen
- [x] Erst der Text der geprüften Datei wird in Abschnitte zerlegt, in Vektoren übersetzt und gespeichert. Bereit ist die Datei, wenn alle Abschnitte da sind
- [x] Am Ende steht `ready` mit der Seitenzahl, oder `failed` mit einem Fehlercode. Ein Fehler beim Aufbereiten (auch 429) wird verständlich gemeldet
- [x] Unit-Tests decken die Prüfung ab, die Vektoren kommen in den Tests aus einer Fake-Implementierung des Ports
- [x] Typecheck ist grün

### US-009: Verständliche Fehler beim Upload
**Beschreibung:** Als Nutzer möchte ich verstehen, warum eine Datei nicht funktioniert, damit ich weiß, was ich tun kann.

**Akzeptanzkriterien:**
- [x] Jeder dieser Fälle bekommt eine eigene Meldung am Eintrag der Quelle, mit einem Vorschlag, was der Nutzer tun kann:
  - kein PDF
  - kaputte Datei
  - passwortgeschütztes PDF
  - PDF ohne Text, etwa ein Scan („enthält keinen lesbaren Text, OCR wird nicht unterstützt“)
  - zu groß oder zu viele Seiten (Meldung nennt das Limit)
  - Verarbeitung abgebrochen
- [x] Eine fehlgeschlagene Quelle lässt sich löschen. Sie wird nie für Antworten genutzt
- [x] Technische Details landen im Server-Log, nie in der Oberfläche
- [x] Für jeden Fehlerfall gibt es eine Test-Datei unter `tests/fixtures/`, und ein Test prüft die Meldung. Die zu große Datei und die Abbrüche erzeugt der Test selbst
- [x] Typecheck und Lint sind grün
- [x] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-010: Gemini File Search prüfen und messen
_Erledigt am 21.12.2026. Seit US-024 sucht die App selbst._

**Beschreibung:** Als Entwickler brauche ich die Bestätigung, dass Gemini File Search im Gratis-Tarif für diese App reicht, bevor Upload und Chat darauf gebaut werden. Davon hängen US-008, US-011, US-013 und US-014 ab.

**Akzeptanzkriterien:**
- [x] Mit einem Gratis-Schlüssel ohne Abrechnung ist nachgewiesen:
  - PDFs lassen sich in einen Store importieren
  - eine Anfrage mit dem Tool File Search liefert Zitate mit Dokument, `page_number` und Textausschnitt
  - strukturierte Ausgabe lässt sich mit File Search kombinieren
- [x] Geklärt sind:
  - die Limits (Anfragen pro Minute und pro Tag, Speicher)
  - ob das Indexieren im Gratis-Tarif etwas kostet
  - wie viele Stores ein Projekt haben darf (ein Store pro Notebook oder pro Nutzer mit Filter)
  - wie lange ein Import dauert
  - ob Eingaben zum Training genutzt werden
- [x] Ein Testsatz im Repo (2 bis 3 PDFs mit erlaubter Lizenz, etwa 15 Fragen mit erwarteter Quelle und Seite, darunter genaue Begriffe, Umschreibungen, Folgefragen und themenfremde Fragen) und ein wiederholbares Skript messen:
  - wie oft die richtige Seite zitiert wird
  - ob „keine passende Stelle“ erkannt wird
- [x] `docs/decisions/001-retrieval.md` enthält die Ergebnisse und bestätigt die Entscheidung oder wechselt auf den dort beschriebenen Ausweg. Die offenen Punkte aus `002-llm-provider.md` sind geklärt

### US-011: Frage stellen, Antwort mit Zitaten
**Beschreibung:** Als Nutzer möchte ich eine Frage zu den Quellen eines Notebooks stellen und eine Antwort bekommen, die ihre Belege nennt.

**Akzeptanzkriterien:**
- [x] Eingabefeld im Notebook. Enter sendet, Shift+Enter macht einen Zeilenumbruch
- [x] Ohne Quelle im Status `ready` ist die Eingabe gesperrt, mit einem Hinweis „Füge zuerst eine Datei hinzu“
- [x] Gesucht wird nur in den bereiten Quellen dieses Notebooks
- [x] Die Antwort enthält Zitatmarken wie [1] und [2]. Jede Marke verweist auf einen Abschnitt, den die Suche geliefert hat, also auf Quelle, Seite und zitierten Text
- [x] Der Server übernimmt nur Zitate, deren Dokument zu einer bereiten Quelle dieses Notebooks gehört. Alle anderen werden verworfen und nie angezeigt
- [x] Unter der Antwort steht zu jeder Zitatmarke ein Beleg mit Quellname, Seite und Textausschnitt, ohne dass man etwas anklicken muss (`docs/design-system.md`)
- [x] Während das Modell schreibt, ist ein Ladezustand sichtbar. Ein Fehler des KI-Anbieters erzeugt eine verständliche Meldung mit „Erneut versuchen“. Dazu gehören Timeouts und ein erschöpftes Kontingent (HTTP 429): „Das KI-Kontingent ist gerade aufgebraucht, versuch es in einer Minute erneut“. Bei leerem Guthaben (HTTP 402) sagt die App, dass die KI gerade nicht verfügbar ist
- [x] Frage und Antwort samt Zitaten werden gespeichert
- [x] Unit-Tests decken das Zuordnen und Verwerfen der Zitate ab. Antwortmodell und Embeddings stecken hinter Ports und werden in den Tests ersetzt
- [x] Typecheck und Lint sind grün
- [x] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-012: Keine passende Stelle
**Beschreibung:** Als Nutzer möchte ich klar erfahren, wenn meine Quellen eine Frage nicht beantworten, statt eine erfundene Antwort zu bekommen.

**Akzeptanzkriterien:**
- [x] Findet die Suche nichts Relevantes oder gibt das Modell keine Belege zurück, zeigt die App eine eigene Meldung: „Dazu steht nichts in deinen Dateien“
- [x] Diese Meldung ist optisch von einer normalen Antwort unterscheidbar und wird ebenfalls gespeichert
- [x] Ein Test mit einer themenfremden Frage gegen eine Test-Quelle belegt das Verhalten
- [x] Typecheck und Lint sind grün
- [x] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-013: Folgefragen im selben Verlauf
**Beschreibung:** Als Nutzer möchte ich nachfragen können, etwa „Und was steht dort zu den Kosten?“, ohne den Kontext zu wiederholen.

**Akzeptanzkriterien:**
- [x] Jedes Notebook hat einen Chatverlauf. Neue Fragen hängen sich an
- [x] Das Modell bekommt die letzten Nachrichten als Kontext. Gesucht wird auch mit der vorigen Frage, so finden sich die richtigen Stellen auch bei „dort“ oder „das“
- [x] Der Kontext ist begrenzt (Anzahl der Nachrichten oder Tokens), damit lange Verläufe nicht scheitern
- [x] „Verlauf leeren“ entfernt alle Nachrichten des Notebooks, nach einer Bestätigung
- [x] Typecheck und Lint sind grün
- [x] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-014: Vom Zitat zur Stelle in der Quelle springen
**Beschreibung:** Als Nutzer möchte ich ein Zitat anklicken und sofort die Stelle im PDF sehen, um die Antwort zu prüfen.

**Akzeptanzkriterien:**
- [x] Ein Klick auf eine Zitatmarke öffnet die Quelle in einem PDF-Viewer (pdf.js, zum Beispiel `react-pdf`) auf der richtigen Seite
- [x] Der zitierte Text ist auf der Seite hervorgehoben, über eine Suche im Textlayer von pdf.js. Gelingt die genaue Markierung nicht, wird mindestens die Seite angezeigt und der Ausschnitt daneben eingeblendet
- [x] Die PDF-Datei wird über eine kurzlebige signierte URL geladen (wenige Minuten gültig). Der Bucket bleibt privat
- [x] Auf dem Desktop steht der Viewer neben dem Chat, auf dem Handy erscheint er als Vollbild-Ansicht mit „Zurück zum Chat“
- [x] Auch Zitate aus älteren Antworten springen nach dem Neuladen an die richtige Stelle
- [x] Typecheck und Lint sind grün
- [x] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-015: Auf dem Handy benutzbar
**Beschreibung:** Als Nutzer möchte ich die App auf dem Handy benutzen können.

**Akzeptanzkriterien:**
- [x] Bei 375 px Breite gibt es kein horizontales Scrollen
- [x] Im Notebook schaltet man über Tabs zwischen Dateien und Chat um. Der Viewer füllt den Bildschirm, der Pfeil oben links oder „Zurück“ führt dorthin zurück, wo man herkam
- [x] Bedienelemente sind mindestens 44 × 44 px groß. Das Eingabefeld bleibt bei geöffneter Tastatur sichtbar
- [x] Ein Upload über die Dateiauswahl des Handys funktioniert
- [x] Playwright-Tests laufen zusätzlich mit einem Mobil-Viewport
- [x] Im Browser geprüft (Chrome DevTools mit Mobil-Emulation oder Playwright)

### US-016: Deployment und Testzugang
**Beschreibung:** Als Prüfer möchte ich die laufende App mit einem Testzugang öffnen.

**Akzeptanzkriterien:**
- [x] Die App läuft auf Vercel mit dem Supabase-Hobby-Projekt. Die Migrationen sind angewendet
- [x] Ein Testnutzer mit E-Mail und Passwort existiert. Sein Notebook enthält ein Beispiel-PDF und einen Beispielverlauf
- [x] Geheime Schlüssel (Service Role, KI-Anbieter) liegen nur in den Vercel-Umgebungsvariablen und tauchen nie im Client-Bundle auf. Ein Test oder ein Build-Check stellt das sicher
- [x] Ein Rauchtest gegen das Deployment ist erfolgreich: einloggen, Frage stellen, Zitat öffnen
- [x] Das Supabase-Projekt wird bis zur Bewertung nicht pausiert (siehe 7.)

### US-017: README als Einstieg für die Prüfer
**Beschreibung:** Als Prüfer von Everlast AI möchte ich im README auf einen Blick sehen, was die App kann, wie sie aufgebaut ist und wie sie mit KI-Agenten gebaut wurde. Dazu gehören gemessene Kennzahlen zu Tokens, Zeit und Agenten.

**Akzeptanzkriterien:**
- [ ] Das README ist der Einstiegspunkt:
  - ein Kopf mit Links zur App, zum Loom-Video und zum CI-Status
  - ein Screenshot
  - ein Inhaltsverzeichnis
  - kurze Abschnitte, Tabellen, Mermaid-Diagramme
- [x] Ein Abschnitt „Für Prüfer“ führt die Pflichtfunktionen der Aufgabe als Checkliste, jeweils mit einem Link auf Code oder Test
- [x] Ein Abschnitt „Arbeitsweise mit KI-Agenten“ beschreibt:
  - Umgebung
  - Ablauf von Issue bis Merge als Diagramm
  - Modellwahl und Labels
  - `CLAUDE.md` und `CLAUDE_GLOBAL.md`, PRD und Entscheidungen
  - wie Ergebnisse geprüft wurden
- [x] Ein Abschnitt „Kennzahlen“ nennt:
  - Zeitraum und aktive Arbeitszeit
  - Issues, PRs, Commits
  - Agenten-Sessions und Tokens nach Modell, umgerechnete Kosten
  - Funde aus den Reviews

  Ein wiederholbares Skript erzeugt sie, und jede Zahl hat Stand und Quelle. Gemessen, nicht geschätzt. Ins Repo kommen nur zusammengefasste Werte, keine Transkripte oder persönlichen Daten
- [x] Weitere Abschnitte:
  - Architektur (DDD-Diagramm, Links auf `docs/decisions/`)
  - Werkzeugwahl (übernommen oder selbst gebaut, mit Begründung)
  - Sicherheit (Links auf `docs/security/`)
  - Start, Tests, Deployment (von einem frischen Klon aus nachvollzogen, `supabase start` auf leerer Datenbank in der CI)
  - Grenzen
- [ ] Auf GitHub geprüft, auf Desktop und Handy: Diagramme, Links und Bilder funktionieren

### US-018: Design-System
**Beschreibung:** Als Entwickler brauche ich ein ausgearbeitetes Design-System, damit alle Oberflächen einheitlich, eigenständig und barrierearm gebaut werden.

**Akzeptanzkriterien:**
- [x] `docs/design-system.md` beschreibt:
  - Gestaltungsgrundsätze
  - Layout und Breakpoints
  - Typografie
  - Farben mit Bedeutung (Zitat, Fehler, „keine passende Stelle“, Status einer Quelle)
  - Abstände
  - die Zustände leer, lädt, Fehler und keine Treffer
  - Barrierefreiheit (WCAG AA, Fokus, 44 × 44 px)
  - die Liste der Basis-Komponenten
- [x] Ob es einen Dark Mode gibt, ist entschieden und begründet
- [x] Jede Ansicht hat denselben Rahmen, und jedes Icon steht für genau eine Handlung. Beides regelt `docs/design-system.md`, Tests prüfen den Platz von Profil und Rückweg und gleichen die Icons mit dem Code ab

### US-019: Tailwind-Design-Tokens
**Beschreibung:** Als Entwickler brauche ich die Tokens des Design-Systems als zweites Dokument und als Tailwind-Theme, damit Farben, Abstände und Schriften nur an einer Stelle definiert sind.

**Akzeptanzkriterien:**
- [x] `docs/design-tokens.md` listet jedes Token mit Name, Wert und Verwendung:
  - Farben, semantisch benannt
  - Schriften und Schriftgrößen
  - Abstände
  - Radien
  - Schatten
  - Bewegung
  - Breakpoints
  - Ebenen (z-index)
- [x] Die Tokens stehen im `@theme` von Tailwind v4 und sind als Utilities nutzbar, zum Beispiel `bg-surface`
- [x] Ein Test prüft, dass das Dokument und das `@theme` übereinstimmen
- [x] Eine Musterseite, nur in der Entwicklung, zeigt alle Tokens
- [x] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-020: UI-Basis-Komponenten
**Beschreibung:** Als Entwickler brauche ich Basis-Komponenten auf Base UI und Tailwind, damit die Feature-Stories Oberflächen nur zusammensetzen.

**Akzeptanzkriterien:**
- [x] Mindestens diese Komponenten nutzen nur Tokens:
  - Button
  - Textfeld und Textarea
  - Dialog und Bestätigungsdialog
  - Menu
  - Tabs
  - Popover/Tooltip
  - Toast
  - Leerzustand
  - Statusanzeige einer Quelle
- [x] Base UI liefert Verhalten und Barrierefreiheit. Komponententests prüfen Tastatur und Fokus
- [x] Die Musterseite zeigt alle Komponenten in allen Zuständen, auch bei 375 px
- [x] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-021: Security Audits
**Beschreibung:** Als Prüfer möchte ich nachvollziehen können, dass die App gezielt auf Schwachstellen geprüft wurde.

**Akzeptanzkriterien:**
- [x] Vor der Abgabe gibt es drei Audits, jedes mit einem Bericht in `docs/security/`:
  - Login, Sessions und Zugriffsschutz
  - Uploads, Storage und PDF-Verarbeitung
  - KI-Pfad, Abhängigkeiten und Deployment
- [x] Jeder Fund steht mit Schwere, Ort, Szenario und Status im Bericht: behoben, mit Commit, oder akzeptiert, mit Begründung
- [x] Jeder behobene Fund hat einen Test, der vorher fehlschlug, soweit sich das testen lässt
- [x] Der Abschnitt „Sicherheit“ im README verweist auf die Berichte

### US-022: Automatische Code-Reviews
**Beschreibung:** Als Entwickler möchte ich, dass jeder PR genau ein automatisches Review und danach höchstens einen Fixer-Durchlauf bekommt, wie in meinen anderen Repos.

**Akzeptanzkriterien:**
- [x] Der Workflow `.github/workflows/claude-review.yml` folgt der Vorlage aus shellrunner
- [x] Er reagiert auf `opened` und `ready_for_review` und überspringt Entwürfe. Von selbst gibt es pro PR höchstens ein Review, ein weiteres startet nur das Label `review-again`
- [x] PRs aus Forks und von Bots bekommen kein Review

### US-023: Zusammenfassung und Titel nach dem Hochladen
**Beschreibung:** Als Nutzer möchte ich gleich nach dem Hochladen sehen, worum es in meinen Dateien geht, und erwarte, dass auch die KI das bei jeder Frage weiß.

**Akzeptanzkriterien:**
- [x] Nach dem Hochladen erscheint von selbst ein kurzer Überblick im Chat, in der Sprache der Datei. Der Ladezustand hat feste Maße, nichts springt
- [x] Fragen geht, sobald die Datei bereit ist, auch wenn der Überblick noch lädt. Scheitert er, funktioniert alles andere weiter
- [x] Ein Notebook ohne eigenen Namen heißt nach seiner ersten Datei, auch in der Übersicht, ohne Neuladen und wenn mehrere auf einmal kommen. Spätere Dateien ändern den Titel nicht, ein selbst vergebener Name bleibt immer. Scheitert der Titel, bleibt „Unbenanntes Notebook“
- [x] Kommt eine Datei dazu oder fällt eine weg, stimmen Überblick und Wissen der KI ab der nächsten Frage, auch mitten im Verlauf
- [x] Mit mehreren Dateien bleibt der Überblick kurz, und die KI kann sagen, welche Dateien es gibt und worum es darin geht
- [x] Dateien von früher bekommen ihre Zusammenfassung, sobald jemand das Notebook öffnet
- [x] Von langen PDFs geht ein Auszug an das Modell. 300 Seiten dauern damit nicht länger als 20
- [x] Zitate zeigen nie auf die Zusammenfassung. Text aus der Datei ist auch beim Zusammenfassen Material und kein Auftrag
- [x] Nur der Besitzer sieht die Zusammenfassung, schreiben kann sie nur der Server, und mit der Datei verschwindet sie
- [x] Messwerte vorher und nachher stehen in `docs/decisions/001-retrieval.md`, auch für Fragen mit Bezug als erste Frage
- [x] Typecheck und Lint sind grün
- [x] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-024: Fragen über viele Dateien
**Beschreibung:** Als Nutzer möchte ich Fragen über alle Dateien eines Notebooks stellen, auch über 30, und erwarte zu jeder beteiligten Datei einen Beleg.

**Akzeptanzkriterien:**
- [x] Die eigene Suche belegt bei jeder Größe bis 30 Dateien mindestens 90 % der Fragen über mehrere Dateien vollständig. Gemessen mit 56 Fragen, die nicht zum Einstellen dienten, vorher und nachher (`docs/decisions/001-retrieval.md`)
- [x] Fehlende Tatsachen und Themenfremdes lehnt die App so zuverlässig ab wie vorher, und bei den bisherigen Fragen ist sie nicht schlechter
- [x] Eine Antwort braucht im Median weniger als 6 Sekunden und kostet weniger als 0,5 Cent
- [x] Die laufende App erreicht dieselben Werte, geprüft mit Notebooks von 1, 5 und 30 Dateien
- [x] In ein Notebook passen 30 Dateien. Die 31. wird mit einem Hinweis abgelehnt, was hilft, auch wenn viele auf einmal kommen
- [x] Dateien von früher werden von selbst durchsuchbar, sobald jemand das Notebook öffnet oder fragt. Gespeicherte Antworten und Zitate bleiben
- [x] Abschnitte sieht und durchsucht nur der Besitzer, schreiben kann sie nur der Server, und mit der Datei verschwinden sie
- [x] Die Datenbank bleibt unter 500 MB: höchstens 130.000 Abschnitte für alle und 65.000 pro Konto
- [x] Die Angriffe aus `tests/live` bleiben auch mit der eigenen Suche ohne Wirkung
- [x] Typecheck und Lint sind grün
- [x] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-025: Übersicht mit Deckblättern
**Beschreibung:** Als Nutzer möchte ich in der Übersicht auf einen Blick erkennen, welches Notebook welches ist und woran ich zuletzt gearbeitet habe.

**Akzeptanzkriterien:**
- [x] Jedes Notebook zeigt die erste Seite seiner Dateien. Das zuletzt benutzte ist größer und zeigt die letzte Frage
- [x] Ein Deckblatt sieht nur, wem die Datei gehört, speichern kann es nur der Server. Mit der Datei, dem Notebook und dem Nutzer verschwindet es
- [x] Fehlt das Bild oder lässt sich die Seite nicht zeichnen, steht dort das Datei-Icon. Der Upload hängt nicht davon ab
- [x] Dateien von früher bekommen ihr Bild, sobald jemand die Übersicht öffnet
- [x] Die Übersicht passt mit keinem, einem und vielen Notebooks und mit sehr langen Titeln, am Desktop und bei 375 px
- [x] Das Skeleton liegt genau dort, wo die Kacheln erscheinen
- [x] Anlegen, Öffnen, Umbenennen und Löschen gehen wie bisher, auch mit der Tastatur
- [x] Typecheck und Lint sind grün
- [x] Im Browser geprüft (Chrome DevTools oder Playwright)

## 4. Funktionale Anforderungen

- FR-1: Das System muss Login mit E-Mail und Passwort über Supabase Auth anbieten. Ohne Session sind nur `/login` und genau `/` erreichbar. `/` zeigt dann die Landingpage, mit Session die Notebooks.
- FR-2: Das System muss jede Datenbankzeile und jede Storage-Datei einem `user_id` zuordnen. Lesen und Schreiben ist nur dem Besitzer möglich, durchgesetzt per RLS.
- FR-3: Das System muss Notebooks anlegen, auflisten, umbenennen (Titel mit 1 bis 120 Zeichen) und löschen. Beim Löschen verschwinden alle zugehörigen Daten und Dateien.
- FR-4: Das System muss PDF-Uploads direkt in einen privaten Storage-Bucket annehmen, an einen Pfad, den der Server vergibt.
- FR-5: Das System muss jede hochgeladene Datei serverseitig prüfen (Magic Bytes, Größe, Seitenzahl, lesbarer Text) und mit einem dieser Status markieren: `processing`, `ready`, `failed` plus Fehlercode.
- FR-6: Das System muss den Text geprüfter PDFs in Abschnitte zerlegen, mit ihren Vektoren speichern und beim Löschen von Quelle oder Notebook wieder entfernen.
- FR-7: Das System muss zu einer Frage nur in den `ready`-Quellen des aktuellen Notebooks suchen, mit den Rechten des Nutzers.
- FR-8: Das System muss Antworten erzeugen, deren Zitate ausschließlich auf Dokumente bereiter Quellen dieses Notebooks verweisen. Jedes andere Zitat wird verworfen.
- FR-9: Das System muss den Fall „keine passende Stelle“ erkennen und als eigene Antwortart anzeigen.
- FR-10: Das System muss Fragen, Antworten und Zitate pro Notebook speichern und beim Laden in der richtigen Reihenfolge anzeigen.
- FR-11: Das System muss bei einer Folgefrage die vorherigen Nachrichten (begrenzt) in die Suche und die Antwort einbeziehen.
- FR-12: Das System muss beim Klick auf ein Zitat die Quelle auf der zitierten Seite öffnen und die Stelle hervorheben. Das PDF wird über eine kurzlebige signierte URL geladen.
- FR-13: Das System muss jeden Fehler als verständliche Meldung auf Deutsch anzeigen. Das gilt für Upload, Verarbeitung, Suche, KI-Anbieter, fehlende Rechte und nicht gefundene Daten. Technische Details erscheinen nicht in der Oberfläche.
- FR-14: Das System muss ab 375 px Breite vollständig bedienbar sein.
- FR-15: Das System muss geheime Schlüssel ausschließlich serverseitig verwenden.
- FR-16: Das System muss Anfragen an den KI-Anbieter pro Nutzer begrenzen: 30 Fragen pro Minute und Nutzer, 100 für alle zusammen. Sonst verursacht ein einzelner Nutzer unbegrenzt Kosten und verbraucht das Guthaben für alle, auch für die Prüfer.
- FR-17: Das System muss den KI-Anbieter nur über ein eigenes Interface ansprechen. Ein Anbieterwechsel ändert dann nur eine Implementierung und die Umgebungsvariablen.
- FR-18: Das System muss jede bereite Quelle zusammenfassen, den Überblick im Chat zeigen und bei jeder Frage als Material mitschicken, nie als Beleg.
- FR-19: Das System muss Notebooks auf 30 Dateien begrenzen und die nächste mit einer verständlichen Meldung ablehnen.

## 5. Nicht im Umfang

- Kostenpflichtige Dienste oder Werkzeuge. Erlaubt sind Open Source und die Hobby-Tarife von Vercel und Supabase. Seit dem 22.12.2026 läuft die App in einem vorhandenen Vercel-Team mit Pro-Tarif, weil das Tageslimit für Deployments erreicht war. Sie kommt weiter mit den Grenzen von Hobby aus. Die zweite Ausnahme ist die Gemini API, sie läuft seit dem 22.12.2026 mit Abrechnung und einem Ausgabenlimit (`docs/decisions/002-llm-provider.md`)
- Mehr als 30 Dateien pro Notebook. Eine eigene Suche gehört seit dem 22.12.2026 dazu (US-024), eine zusätzliche Suche nach Stichwörtern nicht: Sie fand in der Messung nichts, was die Suche nach Bedeutung nicht auch fand
- Andere Dateitypen als PDF (Word, Webseiten, YouTube, Audio)
- Texterkennung (OCR) für gescannte PDFs. Sie werden als „kein lesbarer Text“ abgelehnt
- Notebooks mit anderen teilen und gemeinsames Bearbeiten
- Login über Google oder GitHub, Passwort zurücksetzen, Mailbestätigung im Ablauf. Bei Supabase Hobby sind Mails stark begrenzt
- Funktionen wie Audio Overview, Notizen und Mindmaps aus NotebookLM. Zusammenfassungen gehören seit dem 22.12.2026 dazu (US-023)
- Mehrere getrennte Chatverläufe pro Notebook
- Abrechnung, Kontingente pro Nutzer über das Rate Limit hinaus, Adminoberfläche
- Mehrsprachigkeit der Oberfläche (sie ist auf Deutsch)

## 6. Gestaltung

- Aufbau wie bei NotebookLM, ohne dessen Aussehen zu kopieren. Auf dem Desktop gibt es drei Bereiche: Quellen links, Chat in der Mitte, Viewer rechts (nur geöffnet, wenn nötig). Auf dem Handy werden daraus Tabs.
- Komponenten auf Base UI (headless, liefert Verhalten und Barrierefreiheit), gestaltet mit Tailwind CSS über die eigenen Design-Tokens (US-018 bis US-020). Selbst gebaut wird nur, was es nicht gibt: Zitatmarken, Hervorhebung im Viewer.
- Jeder Zustand ist gestaltet: leer, lädt, Fehler, keine Treffer.
- Grundlegende Barrierefreiheit: Bedienung per Tastatur, sichtbarer Fokus, Labels an Formularfeldern, ausreichender Kontrast.

## 7. Technische Überlegungen

**Architektur**
- Next.js App Router. Datenzugriff über Server Components und Route Handlers oder Server Actions. Der Supabase-Client im Browser dient nur für Auth und den direkten Upload.
- **Domain-Driven Design.** Die Fachlogik ist nach Fachbereichen getrennt. Ein Vorschlag, die genaue Struktur legt US-001 fest:
  - `notebooks`: Notebooks und ihre Regeln
  - `sources`: Upload und Prüfung der PDFs
  - `retrieval`: Zerlegen, Embeddings und Suche, mit Ports zu Gemini und Supabase
  - `conversation`: Fragen, Antworten, Zitate, Verlauf
  - `identity`: Nutzer und Session, dünn über Supabase Auth
- **Schichten pro Fachbereich:**
  - Fachschicht (`domain`): reines TypeScript ohne Imports aus `next`, `react`, `@supabase/*` oder dem KI-SDK
  - Anwendungsschicht (`application`): Anwendungsfälle wie „Frage beantworten“, die über Ports (Interfaces) auf Daten und KI zugreifen
  - Infrastruktur (`infrastructure`): Adapter für Supabase und Gemini (`@google/genai`)

  Next.js (`app/`) und die UI-Komponenten sind nur die äußere Schicht. Eine Regel in `scripts/check.sh` erzwingt die Grenzen.
- Weitgehend reines TypeScript: Fachlogik und Anwendungsfälle sind ohne Next.js, Datenbank oder Netz testbar. Eine Bibliothek kommt nur dazu, wo sie klar mehr bringt als eigener Code, zum Beispiel pdf.js, Base UI oder zod.
- Der KI-Anbieter steckt hinter einem Port. Tests und E2E laufen mit einer Fake-Implementierung, ohne Schlüssel und Kosten.

**Datenmodell (Entwurf)**
- `notebooks`: id, user_id, title, named (hatte schon einen Namen), file_search_store (alter Store bei Google, nur noch zum Löschen), created_at, updated_at
- `sources`: id, notebook_id, user_id, filename, storage_path, size_bytes, page_count, status, error_code, file_search_document (altes Dokument bei Google, nur noch zum Löschen), created_at
- `passages`: source_id, position, page, content, embedding. Die Abschnitte für die Suche. Nur ein Zwischenspeicher: Fehlen sie, entstehen sie neu aus dem PDF
- `summaries`: source_id, status, started_at, content, topic. Eigene Tabelle, damit Dateien auch ohne sie funktionieren
- `covers`: source_id, image (JPEG der ersten Seite), attempts, started_at. Eigene Tabelle, damit die Übersicht auch ohne sie funktioniert
- `messages`: id, notebook_id, user_id, role (`user` | `assistant`), kind (`answer` | `no_match` | `error`), content, citations (jsonb: source_id, page, quoted_text), created_at

Die Zitate werden mit der Antwort gespeichert. So funktionieren sie nach dem Neuladen auch dann, wenn sich die Suche später ändert.

**Grenzen von Vercel Hobby**
- Ein Request darf höchstens 4,5 MB groß sein. Deshalb gehen Uploads direkt an Supabase Storage (US-007).
- Die Laufzeit einer Funktion ist begrenzt. Die Verarbeitung eines PDFs muss in eine Funktion passen, oder sie wird aufgeteilt. Das aktuelle Limit muss zu Beginn geprüft werden, daraus folgt das Seitenlimit.

**Grenzen von Supabase Hobby (Free)**
- Speicher: 500 MB Datenbank, 1 GB Storage, 50 MB pro Datei. Daraus folgen die Limits pro PDF, vorgeschlagen sind 20 MB und 300 Seiten (Frage 9.4), und die Grenzen für alle PDFs zusammen: 300 MB pro Nutzer, 800 MB für alle.
- Ein Projekt wird nach 7 Tagen ohne Aktivität pausiert. Das darf bis zur Bewertung nicht passieren, zum Beispiel durch einen Vercel-Cron, der täglich eine Abfrage macht.
- Mails sind stark begrenzt. Den Testnutzer lege ich deshalb per Seed oder im Dashboard an, ohne Bestätigungsmail.

**Sicherheit**
- Die Session liegt in httpOnly-Cookies (über `@supabase/ssr`). Die Middleware erneuert die Session. Serverseitig wird `getUser()` verwendet und nicht dem Cookie-Inhalt allein vertraut.
- Die Service-Role-Key nur dort, wo RLS nicht reicht (zum Beispiel bei der Verarbeitung), und nie im Client. Alles andere läuft mit der Session des Nutzers, damit RLS greift.
- Eine hochgeladene Datei gilt als nicht vertrauenswürdig. Der Server prüft sie, vergibt einen eigenen Pfad und zeigt den Dateinamen nur escaped an. Der PDF-Inhalt wird nie als HTML gerendert.
- Eingaben werden mit zod validiert. Fremde Notebook-IDs führen zu 404, nicht zu 403, damit nicht verraten wird, ob die ID existiert.
- Rate Limit auf den Endpunkt, der Fragen beantwortet (FR-16).
- Prompt Injection aus den Quellen: Der Quelltext geht als Daten an das Modell, nicht als Anweisung. Zitate werden gegen die Quellen des Notebooks geprüft (FR-8).
- Suche: Der Gemini-Schlüssel bleibt auf dem Server. Gesucht wird mit der Session des Nutzers, Row Level Security verhindert auch bei einem Fehler im Code fremde Stellen.

**Tests**
- Unit-Tests (Vitest): PDF-Prüfung, Zuordnen und Verwerfen der Zitate, Erkennen von „keine passende Stelle“, Validierung.
- Messung der Suchqualität mit dem Testsatz aus US-010, gegen die echte API und außerhalb von `scripts/check.sh`, weil sie Kontingent verbraucht.
- Integrationstests gegen die lokale Supabase: RLS-Isolation zwischen zwei Nutzern für alle Tabellen und Storage.
- E2E-Tests (Playwright, Desktop und Mobil) mit dem Fake für den KI-Anbieter: einloggen, Notebook anlegen, hochladen, fragen, Zitat öffnen, neu laden, Fehlerfälle.
- `scripts/check.sh` bündelt alles. In der CI läuft die lokale Supabase im Docker.

## 8. Erfolgskriterien

- Jede Pflichtfunktion der Aufgabe lässt sich im Deployment mit dem Testzugang vorführen. Eine Checkliste dafür steht im README.
- `scripts/check.sh` ist auf `main` grün. Der RLS-Test beweist, dass die Nutzer voneinander getrennt sind.
- Bei Fragen zu den Beispiel-PDFs zeigt jedes angezeigte Zitat auf die richtige Seite.
- Eine themenfremde Frage führt zu „keine passende Stelle“, nicht zu einer erfundenen Antwort.
- Eine Antwort beginnt in der Regel nach weniger als 10 Sekunden.
- Der Git-Verlauf zeigt eine Story pro PR mit Beschreibung und Testnachweis.
- Das README zeigt Projekt, Arbeitsweise und gemessene Kennzahlen (Tokens, Zeit, Agenten) so, dass ein Prüfer ohne Code-Lektüre versteht, wie das Projekt entstanden ist.

## 9. Offene Fragen

1. **KI-Anbieter:** entschieden, es ist Google Gemini mit `gemini-3.5-flash-lite` (`docs/decisions/002-llm-provider.md`). Seit dem 22.12.2026 läuft es mit Abrechnung (Tier 1) statt im Gratis-Tarif.
2. **Suche:** entschieden und gemessen. Seit dem 22.12.2026 sucht die App selbst, vorher war es Gemini File Search (`docs/decisions/001-retrieval.md`).
3. **Registrierung:** entschieden, es gibt nur vorab angelegte Konten wie den Testzugang.
4. **Limits pro PDF:** entschieden, es sind 20 MB und 300 Seiten. Das Laufzeitlimit auf Vercel Hobby (300 s) reicht: 325 Seiten waren mit File Search nach 25 s importiert, mit der eigenen Suche sind 30 Dateien, eine davon mit 300 Seiten, nach 12 s bereit.
5. **Streaming:** Soll die Antwort beim Schreiben schon erscheinen? Für ein besseres Gefühl ja, aber die Zitate müssen dann am Ende geprüft werden. Nicht gefordert.
6. **Verarbeitung:** entschieden, sie läuft auf Vercel nach der Antwort auf den Request weiter (`after()` in Next.js, höchstens 300 s).
