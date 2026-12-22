# Security Audit 1: Login, Sessions und Zugriffsschutz

- **Datum:** 2026-12-22
- **Geprüfter Stand:** `main` nach PR #44 (`c826c82`)
- **Umgebung:** nur lokal, Produktions-Build gegen die lokale Supabase. Die laufende App und das Cloud-Projekt wurden nicht angegriffen.

## Ergebnis

Kein Weg führte an Daten eines anderen Nutzers, weder über die App noch direkt über die Datenbank- und Storage-API. Drei Schwächen sind behoben: eine mittlere bei der Verfügbarkeit des Logins und zwei niedrige, die eine übernommene Nachbar-Subdomain voraussetzen. Sechs Punkte sind bewusst akzeptiert.

| Nr. | Fund | Schwere | Status |
| --- | --- | --- | --- |
| 1 | Anonyme Aufrufe können allen den Login sperren | mittel | behoben, [`9d01fbe`](https://github.com/mkj777/everlast-notebook/commit/9d01fbe), braucht einen Schalter in Supabase |
| 2 | Andere Subdomain löst Aktionen im Namen des Nutzers aus | niedrig | behoben, [`e593fe7`](https://github.com/mkj777/everlast-notebook/commit/e593fe7) |
| 3 | Andere Subdomain schiebt eine fremde Session unter | niedrig | behoben, [`4b0a5f4`](https://github.com/mkj777/everlast-notebook/commit/4b0a5f4) |
| 4 | Die Auth-API von Supabase verrät, ob ein Konto existiert | niedrig | akzeptiert |
| 5 | Viele IPs zusammen können weiter Passwörter raten | niedrig | akzeptiert |
| 6 | Passwort ändern geht ohne das alte | niedrig | akzeptiert, Schalter empfohlen |
| 7 | Nach dem Abmelden gilt ein kopiertes Token bis zu einer Stunde | niedrig | akzeptiert |
| 8 | Angemeldete können unbegrenzt Notebooks und Fragen speichern | niedrig | akzeptiert |
| 9 | Storage meldet bei einer wartenden Datei einen anderen Fehler | Hinweis | akzeptiert |

**Schwere:** _hoch_ heißt fremde Daten oder Konten, _mittel_ heißt Ausfall für andere ohne eigenes Konto, _niedrig_ heißt nur mit weiteren Voraussetzungen oder mit geringer Wirkung.

## Behoben

### 1. Anonyme Aufrufe können allen den Login sperren (mittel)

- **Ort:** `src/proxy.ts`, `src/modules/identity/infrastructure/supabase-auth.ts`
- **Szenario:** Jemand ohne Konto schickt Anfragen mit einem erfundenen, abgelaufenen Session-Cookie. Der Proxy versucht jedes Mal, die Session bei Supabase Auth zu erneuern. Supabase begrenzt solche Anfragen [pro IP](https://supabase.com/docs/guides/auth/rate-limits) und sah für alle Nutzer nur die unseres Servers. Ist das Limit voll, scheitert jeder Login, und wer gerade erneuern muss, wird abgemeldet. Der eigene Zähler für Loginversuche sah diese Aufrufe nicht.
- **Nachgestellt:** gegen das echte Supabase Auth (v2.199.0) in einem eigenen Container mit eingeschaltetem Limit. Nach 60 Aufrufen von einer IP bekam ein richtiger Login von einer anderen IP „Zu viele Versuche“. Mit dem Fix klappt er.
- **Fix:** Der Server gibt die IP des Nutzers als [`Sb-Forwarded-For`](https://supabase.com/docs/guides/auth/rate-limits/ip-forwarding) weiter. Supabase akzeptiert das nur mit dem geheimen Schlüssel. Ihn benutzt nur der Client für die Anmeldung, Daten laufen weiter über die Session des Nutzers.
- **Offen:** In der Cloud wirkt der Fix erst mit „Enable IP address forwarding“ (Authentication > Rate Limits).
- **Test:** `tests/integration/auth-limits.test.ts`

### 2. Andere Subdomain löst Aktionen im Namen des Nutzers aus (niedrig)

- **Ort:** alle Route Handler, die etwas ändern (`src/app/api`, `src/app/logout`)
- **Szenario:** `SameSite=Lax` hält fremde Domains ab, unterscheidet aber keine Subdomains. Eine übernommene Seite auf einer anderen Subdomain von `maximiliankielholz.de` konnte den Nutzer mit einem Formular abmelden. Kannte sie die ID eines Notebooks, konnte sie dort auch Uploads ankündigen. Lesen konnte sie nichts. Server Actions waren nicht betroffen, dort prüft Next.js die Herkunft.
- **Fix:** Der Proxy lehnt schreibende Anfragen ab, die laut `Sec-Fetch-Site` nicht von der eigenen Adresse kommen. Das gilt auch für neue Routen.
- **Test:** `tests/e2e/csrf.spec.ts`, im echten Browser mit einer Seite auf einem anderen Port

### 3. Andere Subdomain schiebt eine fremde Session unter (niedrig)

- **Ort:** `src/modules/identity/infrastructure/supabase-auth.ts`
- **Szenario:** Eine Subdomain darf Cookies für die ganze Domain setzen. Sie konnte dem Nutzer so die Session des Angreifers unterschieben, und er hätte seine PDFs in dessen Konto geladen.
- **Fix:** Das Cookie heißt jetzt `__Host-session`. Mit diesem Präfix nimmt der Browser es nur von genau dieser Adresse an.
- **Test:** `tests/e2e/login.spec.ts` („setzt sichere Cookies“)

## Akzeptiert

### 4. Die Auth-API von Supabase verrät, ob ein Konto existiert (niedrig)

Über die App ist kein Unterschied zu sehen: gleiche Meldung, im Median 597 und 592 ms. Direkt bei Supabase schon: `/otp` nimmt eine bekannte E-Mail an und lehnt eine unbekannte ab, und ein falsches Passwort dauert bei einem bekannten Konto 83 statt 15 ms. So arbeitet Supabase, die App kann daran nichts ändern. Der nötige öffentliche Schlüssel steht weder im Client-Bundle noch im Repo, geheim ist er aber nicht.

### 5. Viele IPs zusammen können weiter Passwörter raten (niedrig)

Pro IP sind zehn Versuche in fünf Minuten erlaubt. Ein Limit pro Konto gibt es nicht, denn damit könnte jeder ein fremdes Konto aussperren. Schutz bieten hier starke Passwörter: Konten legt nur der Betreiber an. Der Abgleich mit geleakten Passwörtern ist aus, weil Supabase ihn [erst ab dem Pro-Tarif](https://supabase.com/docs/guides/auth/password-security) anbietet.

### 6. Passwort ändern geht ohne das alte (niedrig)

Die App hat dafür keine Funktion, die Auth-API schon. Wer eine Session stiehlt, könnte das Konto damit dauerhaft übernehmen. JavaScript kommt an das Cookie nicht heran (`httpOnly`). Empfohlen ist, „Require current password“ in Supabase einzuschalten. Die App braucht dafür keine Änderung.

### 7. Nach dem Abmelden gilt ein kopiertes Token bis zu einer Stunde (niedrig)

Die App lehnt es sofort ab, weil sie bei jeder Anfrage den Auth-Server fragt. Datenbank und Storage prüfen nur Signatur und Ablauf, so arbeitet Supabase. Ohne Abmelden läuft eine Session nicht ab, eine Höchstdauer gibt es [erst ab dem Pro-Tarif](https://supabase.com/docs/guides/auth/sessions).

### 8. Angemeldete können unbegrenzt Notebooks und Fragen speichern (niedrig)

Je 500 Zeilen in einem Aufruf an die Datenbank-API gingen durch. Das kostet nur Speicherplatz: Uploads und Anfragen an das KI-Modell sind in der Datenbank begrenzt, und die Zeilen sieht nur ihr Besitzer. Solange nur der Betreiber Konten anlegt, reicht das. Vor einer offenen Registrierung braucht es hier Grenzen.

### 9. Storage meldet bei einer wartenden Datei einen anderen Fehler (Hinweis)

Wer an den Pfad eines anderen hochlädt, wird immer abgelehnt. Die Meldung ist aber eine andere, wenn dort gerade ein Upload erwartet wird. Ausnutzen lässt sich das nur, wenn man drei zufällige UUIDs kennt.

## Nachtrag: Landingpage (22.12.2026, #60)

Seit [#60](https://github.com/mkj777/everlast-notebook/issues/60) ist neben `/login` auch genau `/` ohne Session erreichbar, nur mit `GET` und `HEAD`. Der Proxy zeigt dort eine eigene Seite ohne Nutzerdaten, die Startseite selbst läuft ohne Session nie. Seit [#43](https://github.com/mkj777/everlast-notebook/issues/43) ist es auch `/robots.txt`, ein fester Text ohne Daten. Alles andere bleibt zu, auch `/landing` und `/_next/image`. Tests: `tests/e2e/login.spec.ts`, `tests/e2e/landing.spec.ts`

## Was geprüft wurde und in Ordnung war

| Bereich | Wie | Ergebnis |
| --- | --- | --- |
| Schutz aller Seiten und Routen | 20 Pfade ohne Session, darunter `..`, kodierte Zeichen, `.rsc`, `/_next/data`, Großschreibung, dazu 7 Header wie `x-middleware-subrequest` | Weiterleitung, 401 oder 404, nie Inhalt |
| Zweite Prüfung hinter dem Proxy | jede Route und Server Action ohne Session aufgerufen | alle prüfen zuerst den Login. Ein neuer Test ([`68eb101`](https://github.com/mkj777/everlast-notebook/commit/68eb101)) findet künftige von selbst |
| Session | kaputte und leere Cookies, `alg: none`, veränderte Signatur, ausgetauschter Nutzer im Cookie | immer 401. Der Server nutzt überall `getUser()`, nie nur das Cookie |
| Cookie-Flags | im Browser ausgelesen | `HttpOnly`, `Secure`, `SameSite=Lax` |
| Abmelden | vorher kopiertes Cookie danach benutzt | 401 |
| CSRF bei Server Actions | Login mit fremdem und mit `null` als `Origin` | abgelehnt |
| Weiterleitung nach dem Login | `?next=` mit fremder Adresse | immer die Startseite |
| Tabellen | Rechte und Policies aus der Datenbank gelesen, Zugriff als anderer Nutzer und ohne Login | RLS auf allen sechs Tabellen. Ohne Login kein Recht, mit Login nur auf eigene Zeilen in drei Tabellen. Zähler und Funktionen erreicht nur der Server |
| Storage | lesen, auflisten, signieren, überschreiben, verschieben und löschen bei fremden Dateien | nichts davon geht. Die einzige Policy erlaubt das Lesen im eigenen Ordner |
| Fremde IDs (IDOR) | fremde, erfundene und kaputte IDs in jeder Route und Server Action | keine Änderung, gleiche Antwort für fremde und erfundene |
| Geheimer Schlüssel | jede Verwendung gelesen, siehe unten | vor jedem Zugriff auf Nutzerdaten steht eine Prüfung des Besitzers |
| Registrierung | Registrierung, Magic Link und anonyme Anmeldung direkt an der Auth-API | abgeschaltet |
| IP-Adresse beim Login | Doku von Vercel | Vercel [überschreibt `x-forwarded-for`](https://vercel.com/docs/headers/request-headers#x-forwarded-for), fälschen geht nicht |
| Security Advisor von Supabase | `supabase db advisors --type security` | keine Warnung, drei Hinweise zu den absichtlich gesperrten Zählern |

**Wo der geheime Schlüssel wirkt.** Er umgeht Row Level Security. Deshalb zählt, was davor passiert:

| Zugriff | Prüfung des Besitzers davor |
| --- | --- |
| Quelle verarbeiten, abbrechen, löschen | `own.find()` mit der Session des Nutzers |
| Notebook löschen | `ownsNotebook()` mit der Session, in `removeNotebookContents` |
| Frage annehmen | `ownsNotebook()` mit der Session, dann noch einmal `user_id` in `start_answer` |
| Antwort speichern, Store lesen | nur für eine Frage oder Quelle, die eine der Prüfungen oben bestanden hat |
| Upload-URL ausstellen | Pfad aus der Zeile, die der Nutzer gerade selbst angelegt hat |
| Loginversuche zählen, Anmeldung, Zeitplan | keine Notebooks, Dateien oder Fragen im Ergebnis |

Eine fremde Notebook-Seite zeigt „nicht gefunden“ mit Status 200 statt 404. Der Inhalt ist derselbe wie bei einer erfundenen ID, begründet ist das in [PR #35](https://github.com/mkj777/everlast-notebook/pull/35).

## Nicht geprüft

- Hochgeladene Dateien und PDF-Verarbeitung (Audit 2), KI-Pfad, Abhängigkeiten, Security-Header und Deployment (Audit 3)
- Verlauf leeren (#8) und die signierte URL zum PDF (#9), beides noch in Arbeit
- Die Einstellungen in der Cloud. Sie stehen als offene Punkte im PR zu diesem Bericht.
