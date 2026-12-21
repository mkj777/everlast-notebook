# PRD: everlast-notebook

## 1. Überblick

everlast-notebook ist ein kleiner Klon von NotebookLM. Ein Nutzer legt Notebooks an und lädt PDFs als Quellen hoch. Danach stellt er Fragen zu diesen Quellen und bekommt Antworten mit Zitaten. Ein Klick auf ein Zitat springt an die passende Stelle im PDF. Jeder Nutzer sieht nur seine eigenen Notebooks. Alles bleibt nach dem Neuladen erhalten. Die App ist auch auf dem Handy benutzbar.

Das Projekt ist die Testaufgabe einer Bewerbung. Bewertet werden neben dem Funktionsumfang auch die Codequalität und die Tests. Ebenso zählen die Wahl der Werkzeuge (bewährte Bibliotheken oder selbst gebaut), die Sicherheit bei Login und Upload, die Dokumentation und die Architektur. Ein weiterer Punkt ist die Arbeit mit KI-Agenten, die man im Git-Verlauf nachvollziehen kann. Wie schnell abgegeben wird, fließt ebenfalls in die Bewertung ein.

**Feste Entscheidungen**

| Bereich | Wahl |
| --- | --- |
| Sprache, Framework | TypeScript, Next.js (App Router). Die Fachlogik ist weitgehend reines TypeScript |
| Architektur | Domain-Driven Design: Fachbereiche mit einer Fachschicht ohne Framework-Imports, Ports zu Supabase und Gemini |
| UI | Base UI (headless) und Tailwind CSS v4, eigenes Design-System mit Tailwind-Design-Tokens |
| Datenbank, Dateien, Login | Supabase (Hobby): Postgres, Storage, Auth |
| Hosting | Vercel (Hobby) |
| KI | Google Gemini API im Gratis-Tarif mit einem Flash- oder Flash-Lite-Modell, bei Bedarf Googles Embedding-Modell. Vorläufig, siehe `docs/decisions/002-llm-provider.md` |
| Suche in den Quellen | RAG-Pipeline mit Open-Source-Werkzeugen. Welche Stufen und welche Tools das Modell bekommt, wird recherchiert und gemessen (US-010) |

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
- [ ] Next.js mit TypeScript (strict), ESLint und Prettier sind eingerichtet
- [ ] Vitest ist für Unit-Tests eingerichtet, Playwright für E2E-Tests
- [ ] `scripts/check.sh` führt Lint, Typecheck und Tests aus und endet bei einem Fehler mit einem Exit-Code ungleich 0
- [ ] Die GitHub Actions CI ruft `scripts/check.sh` bei jedem PR auf
- [ ] Die lokale Entwicklung läuft gegen eine lokale Supabase (`supabase start`, Docker). Migrationen liegen unter `supabase/migrations/`
- [ ] Eine `CLAUDE.md` enthält, was man im Code nicht sieht
- [ ] Eine `.env.example` listet alle nötigen Variablen ohne Werte
- [ ] Die Ordnerstruktur folgt Domain-Driven Design (siehe 7.). Eine Regel in `scripts/check.sh` verbietet der Fachschicht Imports aus Framework und Infrastruktur
- [ ] Tailwind CSS v4 und Base UI sind eingerichtet

### US-002: Registrieren, Einloggen, Ausloggen
**Beschreibung:** Als Nutzer möchte ich mich mit E-Mail und Passwort einloggen, damit nur ich meine Notebooks sehe.

**Akzeptanzkriterien:**
- [ ] Login mit E-Mail und Passwort läuft über Supabase Auth mit `@supabase/ssr`. Die Session liegt in httpOnly-Cookies
- [ ] Ohne Login leiten alle App-Seiten auf `/login` um, und alle API-Routen antworten mit 401
- [ ] Ein falsches Passwort führt zu einer verständlichen Meldung, die nicht verrät, ob die E-Mail existiert
- [ ] Nach dem Logout ist die Session ungültig, und der Zurück-Button zeigt keine geschützten Daten
- [ ] Ob es eine offene Registrierung gibt, entscheidet Frage 9.3. Der Testzugang funktioniert in jedem Fall
- [ ] Typecheck und Lint sind grün
- [ ] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-003: Datenmodell und Zugriffsschutz
**Beschreibung:** Als Entwickler brauche ich Tabellen mit Row Level Security, damit Daten auch bei einem Fehler im Code nicht zu fremden Nutzern gelangen.

**Akzeptanzkriterien:**
- [ ] Die Tabellen `notebooks`, `sources`, `chunks` und `messages` sind per Migration angelegt (Felder siehe 7.)
- [ ] RLS ist auf allen Tabellen aktiv. Jede Policy prüft `user_id = auth.uid()`
- [ ] Der Storage-Bucket `sources` ist privat. Die Storage-Policies erlauben nur Pfade unter `{auth.uid()}/…`
- [ ] Löschen kaskadiert: Mit einem Notebook verschwinden seine Quellen, Abschnitte und Nachrichten
- [ ] Ein Test belegt: Nutzer B bekommt beim Lesen, Ändern und Löschen der Daten von Nutzer A nichts zurück bzw. einen Fehler. Das gilt für Tabellen und Storage
- [ ] Typecheck ist grün

### US-004: Notebook anlegen
**Beschreibung:** Als Nutzer möchte ich ein Notebook anlegen, um Quellen zu einem Thema zu sammeln.

**Akzeptanzkriterien:**
- [ ] Die Startseite zeigt die eigenen Notebooks, die neuesten zuerst, mit Titel, Anzahl der Quellen und Datum der letzten Änderung
- [ ] „Neues Notebook“ legt ein Notebook mit dem Titel „Unbenanntes Notebook“ an und öffnet es
- [ ] Ohne Notebooks zeigt die Startseite einen Leerzustand mit einem Hinweis auf den ersten Schritt
- [ ] Typecheck und Lint sind grün
- [ ] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-005: Notebook umbenennen
**Beschreibung:** Als Nutzer möchte ich ein Notebook umbenennen, damit ich es wiederfinde.

**Akzeptanzkriterien:**
- [ ] Der Titel lässt sich in der Liste und im Notebook bearbeiten. Enter oder Verlassen des Felds speichert, Escape bricht ab
- [ ] Ein leerer Titel oder einer mit mehr als 120 Zeichen wird abgelehnt, mit einer Meldung am Feld
- [ ] Der neue Titel bleibt nach dem Neuladen erhalten
- [ ] Typecheck und Lint sind grün
- [ ] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-006: Notebook löschen
**Beschreibung:** Als Nutzer möchte ich ein Notebook löschen, wenn ich es nicht mehr brauche.

**Akzeptanzkriterien:**
- [ ] Vor dem Löschen erscheint ein Bestätigungsdialog. Er nennt den Titel und die Zahl der Quellen
- [ ] Gelöscht werden das Notebook, seine Datenbankzeilen und die PDF-Dateien im Storage
- [ ] Danach führt die App auf die Notebook-Liste zurück. Der alte Link zeigt „Notebook nicht gefunden“
- [ ] Typecheck und Lint sind grün
- [ ] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-007: PDF hochladen
**Beschreibung:** Als Nutzer möchte ich PDFs in ein Notebook hochladen, damit ich Fragen dazu stellen kann.

**Akzeptanzkriterien:**
- [ ] Upload per Dateiauswahl und per Drag-and-drop. Mehrere Dateien auf einmal sind möglich
- [ ] Die Datei geht direkt vom Browser in Supabase Storage, über eine signierte Upload-URL. Sie läuft nicht durch eine Vercel-Funktion, denn deren Limit liegt bei 4,5 MB pro Request
- [ ] Der Server vergibt den Speicherpfad selbst (`{user_id}/{notebook_id}/{source_id}.pdf`). Der Dateiname des Nutzers landet nur als angezeigter Name in der Datenbank
- [ ] Jede Quelle zeigt ihren Status: hochladen → verarbeiten → bereit oder fehlgeschlagen
- [ ] Eine Quelle lässt sich einzeln löschen
- [ ] Typecheck und Lint sind grün
- [ ] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-008: PDF verarbeiten
**Beschreibung:** Als Nutzer möchte ich, dass ein hochgeladenes PDF so aufbereitet wird, dass Fragen dazu beantwortet werden können.

**Akzeptanzkriterien:**
- [ ] Der Server prüft die Datei selbst. Die Magic Bytes müssen `%PDF-` lauten, Größe und Seitenzahl müssen unter den Limits liegen. Dem MIME-Typ und der Endung vom Client wird nicht vertraut
- [ ] Der Text wird pro Seite ausgelesen und in Abschnitte zerlegt. Jeder Abschnitt kennt seine Quelle, seine Seite und seine Position
- [ ] Die Abschnitte werden so gespeichert, wie es die Entscheidung aus US-010 verlangt (zum Beispiel Volltextindex und/oder Embedding)
- [ ] Am Ende steht `ready` mit der Seitenzahl oder `failed` mit einem Fehlercode
- [ ] Unit-Tests decken das Zerlegen ab: Seitengrenzen, leere Seiten, sehr lange Absätze
- [ ] Typecheck ist grün

### US-009: Verständliche Fehler beim Upload
**Beschreibung:** Als Nutzer möchte ich verstehen, warum eine Datei nicht funktioniert, damit ich weiß, was ich tun kann.

**Akzeptanzkriterien:**
- [ ] Jeder dieser Fälle bekommt eine eigene Meldung am Eintrag der Quelle, mit einem Vorschlag, was der Nutzer tun kann:
  - kein PDF
  - kaputte Datei
  - passwortgeschütztes PDF
  - PDF ohne Text, etwa ein Scan („enthält keinen lesbaren Text, OCR wird nicht unterstützt“)
  - zu groß oder zu viele Seiten (Meldung nennt das Limit)
  - Verarbeitung abgebrochen
- [ ] Eine fehlgeschlagene Quelle lässt sich löschen. Sie wird nie für Antworten genutzt
- [ ] Technische Details landen im Server-Log, nie in der Oberfläche
- [ ] Für jeden Fehlerfall gibt es eine Test-Datei unter `tests/fixtures/`, und ein Test prüft die Meldung
- [ ] Typecheck und Lint sind grün
- [ ] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-010: RAG-Pipeline und Such-Tools entscheiden (Recherche)
**Beschreibung:** Als Entwickler brauche ich eine begründete und gemessene Entscheidung. Sie legt fest, welche Stufen der RAG-Kette wir bauen und welche Tools das Modell bekommt, um zu suchen und Stellen zusammenzuführen. Davon hängen US-008, US-011 und US-013 ab.

**Akzeptanzkriterien:**
- [ ] Bewertet sind die Stufen:
  - Zerlegen nach Seiten und Struktur
  - Volltextsuche
  - Embeddings
  - hybride Suche mit Zusammenführung
  - Reranker
  - Kontext vor jedem Abschnitt
  - Umformulieren der Frage
  - agentische Suche mit Tools

  Für jede Stufe steht: jetzt bauen, später oder nicht
- [ ] Die Tools des Modells sind festgelegt, zum Beispiel `search_sources`, `read_page` und `list_sources`, mit der höchsten Zahl an Suchschritten und der Regel für die Zusammenführung. Alternativ ist begründet, warum eine feste Pipeline mit einem Schritt reicht
- [ ] Es kommen nur Open-Source-Werkzeuge und der vorhandene Stack zum Einsatz (Postgres-Volltext, pgvector), dazu die Gemini API im Gratis-Tarif. Es wird nichts gekauft. Das fertige RAG von Google („File Search“) wird nicht genutzt
- [ ] Ein Testsatz im Repo (2 bis 3 PDFs, etwa 15 Fragen mit erwarteter Quelle und Seite) und ein wiederholbares Skript messen mindestens zwei Varianten: Treffer unter den besten k, Erkennen von „keine passende Stelle“, gültiges JSON
- [ ] Die Entscheidung liegt als `docs/decisions/001-retrieval.md` vor: Kontext, Optionen, Messergebnisse, Wahl, Folgen. Die offenen Punkte aus `002-llm-provider.md` sind geklärt

### US-011: Frage stellen, Antwort mit Zitaten
**Beschreibung:** Als Nutzer möchte ich eine Frage zu den Quellen eines Notebooks stellen und eine Antwort bekommen, die ihre Belege nennt.

**Akzeptanzkriterien:**
- [ ] Eingabefeld im Notebook. Enter sendet, Shift+Enter macht einen Zeilenumbruch
- [ ] Ohne Quelle im Status `ready` ist die Eingabe gesperrt, mit einem Hinweis „Lade zuerst ein PDF hoch“
- [ ] Gesucht wird nur in den bereiten Quellen dieses Notebooks
- [ ] Die Antwort enthält Zitatmarken wie [1] und [2]. Jede Marke verweist auf einen tatsächlich gefundenen Abschnitt, also auf Quelle, Seite und zitierten Text. Ein Zitat, das auf keinen bekannten Abschnitt zeigt, wird verworfen und nie angezeigt
- [ ] Die Zitate baut die App selbst, weil kleine Modelle keine eingebaute Zitierfunktion haben. Das Modell bekommt die Abschnitte mit kurzen IDs, zum Beispiel `S3`. Es antwortet als strukturiertes JSON: Text mit Marken plus die verwendeten IDs. Der Server prüft jede ID gegen die übergebenen Abschnitte. Liefert das Modell kein gültiges JSON, folgt genau ein neuer Versuch, danach eine Fehlermeldung
- [ ] Fährt man mit der Maus über eine Zitatmarke oder tippt sie an, erscheinen Quellname, Seite und Textausschnitt
- [ ] Während das Modell schreibt, ist ein Ladezustand sichtbar. Ein Fehler des KI-Anbieters erzeugt eine verständliche Meldung mit „Erneut versuchen“. Dazu gehören Timeouts und ein erschöpftes Kontingent des Gratis-Tarifs (HTTP 429): „Das KI-Kontingent ist gerade aufgebraucht, versuch es in einer Minute erneut“
- [ ] Frage und Antwort samt Zitaten werden gespeichert
- [ ] Unit-Tests decken das Zuordnen der Zitate ab. Der KI-Anbieter steckt hinter einem Interface und wird in den Tests ersetzt
- [ ] Typecheck und Lint sind grün
- [ ] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-012: Keine passende Stelle
**Beschreibung:** Als Nutzer möchte ich klar erfahren, wenn meine Quellen eine Frage nicht beantworten, statt eine erfundene Antwort zu bekommen.

**Akzeptanzkriterien:**
- [ ] Findet die Suche nichts Relevantes oder gibt das Modell keine Belege zurück, zeigt die App eine eigene Meldung: „In deinen Quellen habe ich dazu nichts gefunden“
- [ ] Diese Meldung ist optisch von einer normalen Antwort unterscheidbar und wird ebenfalls gespeichert
- [ ] Ein Test mit einer themenfremden Frage gegen eine Test-Quelle belegt das Verhalten
- [ ] Typecheck und Lint sind grün
- [ ] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-013: Folgefragen im selben Verlauf
**Beschreibung:** Als Nutzer möchte ich nachfragen können, etwa „Und was steht dort zu den Kosten?“, ohne den Kontext zu wiederholen.

**Akzeptanzkriterien:**
- [ ] Jedes Notebook hat einen Chatverlauf. Neue Fragen hängen sich an
- [ ] Die Suche und das Modell bekommen die letzten Nachrichten als Kontext. So findet eine Folgefrage mit „dort“ oder „das“ die richtigen Stellen, zum Beispiel weil die Frage vor der Suche umformuliert wird
- [ ] Der Kontext ist begrenzt (Anzahl der Nachrichten oder Tokens), damit lange Verläufe nicht scheitern
- [ ] „Verlauf leeren“ entfernt alle Nachrichten des Notebooks, nach einer Bestätigung
- [ ] Typecheck und Lint sind grün
- [ ] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-014: Vom Zitat zur Stelle in der Quelle springen
**Beschreibung:** Als Nutzer möchte ich ein Zitat anklicken und sofort die Stelle im PDF sehen, um die Antwort zu prüfen.

**Akzeptanzkriterien:**
- [ ] Ein Klick auf eine Zitatmarke öffnet die Quelle in einem PDF-Viewer (pdf.js, zum Beispiel `react-pdf`) auf der richtigen Seite
- [ ] Der zitierte Text ist auf der Seite hervorgehoben. Gelingt die genaue Markierung nicht, wird mindestens die Seite angezeigt und der Ausschnitt daneben eingeblendet
- [ ] Die PDF-Datei wird über eine kurzlebige signierte URL geladen (wenige Minuten gültig). Der Bucket bleibt privat
- [ ] Auf dem Desktop steht der Viewer neben dem Chat, auf dem Handy erscheint er als Vollbild-Ansicht mit „Zurück zum Chat“
- [ ] Auch Zitate aus älteren Antworten springen nach dem Neuladen an die richtige Stelle
- [ ] Typecheck und Lint sind grün
- [ ] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-015: Auf dem Handy benutzbar
**Beschreibung:** Als Nutzer möchte ich die App auf dem Handy benutzen können.

**Akzeptanzkriterien:**
- [ ] Bei 375 px Breite gibt es kein horizontales Scrollen
- [ ] Im Notebook schaltet man über Tabs zwischen Quellen, Chat und Viewer um
- [ ] Bedienelemente sind mindestens 44 × 44 px groß. Das Eingabefeld bleibt bei geöffneter Tastatur sichtbar
- [ ] Ein Upload über die Dateiauswahl des Handys funktioniert
- [ ] Playwright-Tests laufen zusätzlich mit einem Mobil-Viewport
- [ ] Im Browser geprüft (Chrome DevTools mit Mobil-Emulation oder Playwright)

### US-016: Deployment und Testzugang
**Beschreibung:** Als Prüfer möchte ich die laufende App mit einem Testzugang öffnen.

**Akzeptanzkriterien:**
- [ ] Die App läuft auf Vercel mit dem Supabase-Hobby-Projekt. Die Migrationen sind angewendet
- [ ] Ein Testnutzer mit E-Mail und Passwort existiert. Sein Notebook enthält ein Beispiel-PDF und einen Beispielverlauf
- [ ] Geheime Schlüssel (Service Role, KI-Anbieter) liegen nur in den Vercel-Umgebungsvariablen und tauchen nie im Client-Bundle auf. Ein Test oder ein Build-Check stellt das sicher
- [ ] Ein Rauchtest gegen das Deployment ist erfolgreich: einloggen, Frage stellen, Zitat öffnen
- [ ] Das Supabase-Projekt wird bis zur Bewertung nicht pausiert (siehe 7.)

### US-017: Dokumentation
**Beschreibung:** Als Prüfer möchte ich das Projekt verstehen, starten und testen können, ohne den Code zu lesen.

**Akzeptanzkriterien:**
- [ ] Das README beschreibt:
  - was die App kann
  - die Architektur als kurzes Bild oder Text
  - die Entscheidungen mit Links auf `docs/decisions/`
  - den lokalen Start: Voraussetzungen, `supabase start`, `.env.local`, `npm run dev`
  - den Testlauf: `scripts/check.sh`, E2E-Tests
  - das Deployment
- [ ] Ein Abschnitt „Arbeiten mit KI-Agenten“ beschreibt, wie Issues, PRs, CLAUDE.md und Reviews zusammenspielen
- [ ] Ein Abschnitt „Sicherheit“ fasst Login, RLS, Upload-Prüfung und Umgang mit Schlüsseln zusammen
- [ ] Bekannte Grenzen sind genannt, zum Beispiel kein OCR und die Limits

### US-018: Design-System
**Beschreibung:** Als Entwickler brauche ich ein ausgearbeitetes Design-System, damit alle Oberflächen einheitlich, eigenständig und barrierearm gebaut werden.

**Akzeptanzkriterien:**
- [ ] `docs/design-system.md` beschreibt:
  - Gestaltungsgrundsätze
  - Layout und Breakpoints
  - Typografie
  - Farben mit Bedeutung (Zitat, Fehler, „keine passende Stelle“, Status einer Quelle)
  - Abstände
  - die Zustände leer, lädt, Fehler und keine Treffer
  - Barrierefreiheit (WCAG AA, Fokus, 44 × 44 px)
  - die Liste der Basis-Komponenten
- [ ] Ob es einen Dark Mode gibt, ist entschieden und begründet

### US-019: Tailwind-Design-Tokens
**Beschreibung:** Als Entwickler brauche ich die Tokens des Design-Systems als zweites Dokument und als Tailwind-Theme, damit Farben, Abstände und Schriften nur an einer Stelle definiert sind.

**Akzeptanzkriterien:**
- [ ] `docs/design-tokens.md` listet jedes Token mit Name, Wert und Verwendung:
  - Farben, semantisch benannt
  - Schriften und Schriftgrößen
  - Abstände
  - Radien
  - Schatten
  - Bewegung
  - Breakpoints
  - Ebenen (z-index)
- [ ] Die Tokens stehen im `@theme` von Tailwind v4 und sind als Utilities nutzbar, zum Beispiel `bg-surface`
- [ ] Ein Test prüft, dass das Dokument und das `@theme` übereinstimmen
- [ ] Eine Musterseite, nur in der Entwicklung, zeigt alle Tokens
- [ ] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-020: UI-Basis-Komponenten
**Beschreibung:** Als Entwickler brauche ich Basis-Komponenten auf Base UI und Tailwind, damit die Feature-Stories Oberflächen nur zusammensetzen.

**Akzeptanzkriterien:**
- [ ] Mindestens diese Komponenten nutzen nur Tokens:
  - Button
  - Textfeld und Textarea
  - Dialog und Bestätigungsdialog
  - Menu
  - Tabs
  - Popover/Tooltip
  - Toast
  - Leerzustand
  - Statusanzeige einer Quelle
- [ ] Base UI liefert Verhalten und Barrierefreiheit. Komponententests prüfen Tastatur und Fokus
- [ ] Die Musterseite zeigt alle Komponenten in allen Zuständen, auch bei 375 px
- [ ] Im Browser geprüft (Chrome DevTools oder Playwright)

### US-021: Security Audits
**Beschreibung:** Als Prüfer möchte ich nachvollziehen können, dass die App gezielt auf Schwachstellen geprüft wurde.

**Akzeptanzkriterien:**
- [ ] Vor der Abgabe gibt es drei Audits, jedes mit einem Bericht in `docs/security/`:
  - Login, Sessions und Zugriffsschutz
  - Uploads, Storage und PDF-Verarbeitung
  - KI-Pfad, Abhängigkeiten und Deployment
- [ ] Jeder Fund steht mit Schwere, Ort, Szenario und Status im Bericht: behoben, mit Commit, oder akzeptiert, mit Begründung
- [ ] Jeder behobene Fund hat einen Test, der vorher fehlschlug, soweit sich das testen lässt
- [ ] Der Abschnitt „Sicherheit“ im README verweist auf die Berichte

### US-022: Automatische Code-Reviews
**Beschreibung:** Als Entwickler möchte ich, dass jeder PR genau ein automatisches Review und danach höchstens einen Fixer-Durchlauf bekommt, wie in meinen anderen Repos.

**Akzeptanzkriterien:**
- [ ] Der Workflow `.github/workflows/claude-review.yml` folgt der Vorlage aus shellrunner
- [ ] Er reagiert auf `opened` und `ready_for_review` und überspringt Entwürfe. Pro PR gibt es höchstens ein Review
- [ ] PRs aus Forks und von Bots bekommen kein Review

## 4. Funktionale Anforderungen

- FR-1: Das System muss Login mit E-Mail und Passwort über Supabase Auth anbieten. Alle Seiten außer `/login` (und gegebenenfalls `/signup`) verlangen eine Session.
- FR-2: Das System muss jede Datenbankzeile und jede Storage-Datei einem `user_id` zuordnen. Lesen und Schreiben ist nur dem Besitzer möglich, durchgesetzt per RLS.
- FR-3: Das System muss Notebooks anlegen, auflisten, umbenennen (Titel mit 1 bis 120 Zeichen) und löschen. Beim Löschen verschwinden alle zugehörigen Daten und Dateien.
- FR-4: Das System muss PDF-Uploads direkt in einen privaten Storage-Bucket annehmen, an einen Pfad, den der Server vergibt.
- FR-5: Das System muss jede hochgeladene Datei serverseitig prüfen (Magic Bytes, Größe, Seitenzahl, lesbarer Text) und mit einem dieser Status markieren: `processing`, `ready`, `failed` plus Fehlercode.
- FR-6: Das System muss den Text von `ready`-Quellen in Abschnitte mit Quelle, Seite und Position zerlegen und für die Suche speichern.
- FR-7: Das System muss zu einer Frage passende Abschnitte nur aus den `ready`-Quellen des aktuellen Notebooks finden.
- FR-8: Das System muss Antworten erzeugen, deren Zitate ausschließlich auf gefundene Abschnitte verweisen. Ein Zitat ohne passenden Abschnitt wird verworfen.
- FR-9: Das System muss den Fall „keine passende Stelle“ erkennen und als eigene Antwortart anzeigen.
- FR-10: Das System muss Fragen, Antworten und Zitate pro Notebook speichern und beim Laden in der richtigen Reihenfolge anzeigen.
- FR-11: Das System muss bei einer Folgefrage die vorherigen Nachrichten (begrenzt) in die Suche und die Antwort einbeziehen.
- FR-12: Das System muss beim Klick auf ein Zitat die Quelle auf der zitierten Seite öffnen und die Stelle hervorheben. Das PDF wird über eine kurzlebige signierte URL geladen.
- FR-13: Das System muss jeden Fehler als verständliche Meldung auf Deutsch anzeigen. Das gilt für Upload, Verarbeitung, Suche, KI-Anbieter, fehlende Rechte und nicht gefundene Daten. Technische Details erscheinen nicht in der Oberfläche.
- FR-14: Das System muss ab 375 px Breite vollständig bedienbar sein.
- FR-15: Das System muss geheime Schlüssel ausschließlich serverseitig verwenden.
- FR-16: Das System muss Anfragen an den KI-Anbieter pro Nutzer begrenzen, zum Beispiel auf X Fragen pro Minute. Sonst verbraucht ein einzelner Nutzer das Kontingent des Gratis-Tarifs für alle, auch für die Prüfer.
- FR-17: Das System muss den KI-Anbieter nur über ein eigenes Interface ansprechen. Ein Anbieterwechsel ändert dann nur eine Implementierung und die Umgebungsvariablen.

## 5. Nicht im Umfang

- Kostenpflichtige Dienste oder Werkzeuge. Erlaubt sind Open Source, die Hobby-Tarife von Vercel und Supabase und der Gratis-Tarif der Gemini API
- Andere Dateitypen als PDF (Word, Webseiten, YouTube, Audio)
- Texterkennung (OCR) für gescannte PDFs. Sie werden als „kein lesbarer Text“ abgelehnt
- Notebooks mit anderen teilen und gemeinsames Bearbeiten
- Login über Google oder GitHub, Passwort zurücksetzen, Mailbestätigung im Ablauf. Bei Supabase Hobby sind Mails stark begrenzt
- Funktionen wie Audio Overview, Notizen, Zusammenfassungen und Mindmaps aus NotebookLM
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
  - `sources`: Upload, Prüfung, Zerlegen der PDFs
  - `retrieval`: Suche nach passenden Abschnitten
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
- `notebooks`: id, user_id, title, created_at, updated_at
- `sources`: id, notebook_id, user_id, filename, storage_path, size_bytes, page_count, status, error_code, created_at
- `chunks`: id, source_id, notebook_id, user_id, page, ordinal, content, Positionsdaten für die Hervorhebung, plus Suchfelder je nach US-010 (tsvector und/oder embedding)
- `messages`: id, notebook_id, user_id, role (`user` | `assistant`), kind (`answer` | `no_match` | `error`), content, citations (jsonb: chunk_id, source_id, page, quoted_text), created_at

Die Zitate werden mit der Antwort gespeichert. So funktionieren sie nach dem Neuladen auch dann, wenn sich die Suche später ändert.

**Grenzen von Vercel Hobby**
- Ein Request darf höchstens 4,5 MB groß sein. Deshalb gehen Uploads direkt an Supabase Storage (US-007).
- Die Laufzeit einer Funktion ist begrenzt. Die Verarbeitung eines PDFs muss in eine Funktion passen, oder sie wird aufgeteilt. Das aktuelle Limit muss zu Beginn geprüft werden, daraus folgt das Seitenlimit.

**Grenzen von Supabase Hobby (Free)**
- Speicher: 500 MB Datenbank, 1 GB Storage, 50 MB pro Datei. Daraus folgen die Limits pro PDF, vorgeschlagen sind 20 MB und 300 Seiten (Frage 9.4).
- Ein Projekt wird nach 7 Tagen ohne Aktivität pausiert. Das darf bis zur Bewertung nicht passieren, zum Beispiel durch einen Vercel-Cron, der täglich eine Abfrage macht.
- Mails sind stark begrenzt. Den Testnutzer lege ich deshalb per Seed oder im Dashboard an, ohne Bestätigungsmail.

**Sicherheit**
- Die Session liegt in httpOnly-Cookies (über `@supabase/ssr`). Die Middleware erneuert die Session. Serverseitig wird `getUser()` verwendet und nicht dem Cookie-Inhalt allein vertraut.
- Die Service-Role-Key nur dort, wo RLS nicht reicht (zum Beispiel bei der Verarbeitung), und nie im Client. Alles andere läuft mit der Session des Nutzers, damit RLS greift.
- Eine hochgeladene Datei gilt als nicht vertrauenswürdig. Der Server prüft sie, vergibt einen eigenen Pfad und zeigt den Dateinamen nur escaped an. Der PDF-Inhalt wird nie als HTML gerendert.
- Eingaben werden mit zod validiert. Fremde Notebook-IDs führen zu 404, nicht zu 403, damit nicht verraten wird, ob die ID existiert.
- Rate Limit auf den Endpunkt, der Fragen beantwortet (FR-16).
- Prompt Injection aus den Quellen: Der Quelltext geht als Daten an das Modell, nicht als Anweisung. Zitate werden gegen die gefundenen Abschnitte geprüft (FR-8).

**Tests**
- Unit-Tests (Vitest): PDF-Prüfung, Zerlegen, Zuordnen der Zitate, Erkennen von „keine passende Stelle“, Validierung.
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

## 9. Offene Fragen

1. **KI-Anbieter:** vorläufig entschieden, es ist Google Gemini (`docs/decisions/002-llm-provider.md`). Noch offen: Welches Flash-Modell genau? Reichen die Limits des Gratis-Tarifs für die Bewertung? Werden Eingaben zum Training genutzt? Das klärt der Test in US-010.
2. **Suche:** Volltextsuche, Embeddings, hybrid oder ganze Dokumente. Wird in US-010 entschieden.
3. **Registrierung:** Offen für alle (dann ist das Rate Limit wichtig) oder nur vorab angelegte Konten wie der Testzugang?
4. **Limits pro PDF:** Vorgeschlagen sind 20 MB und 300 Seiten. Das hängt vom Laufzeitlimit auf Vercel Hobby ab.
5. **Streaming:** Soll die Antwort beim Schreiben schon erscheinen? Für ein besseres Gefühl ja, aber die Zitate müssen dann am Ende geprüft werden. Nicht gefordert.
6. **Verarbeitung:** Läuft die Verarbeitung im Request nach dem Upload, im Hintergrund (`after()` in Next.js) oder in einer Supabase Edge Function? Hängt von den Laufzeitlimits ab.
