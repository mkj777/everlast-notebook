# Security Audit 2: Uploads, Storage und PDF-Verarbeitung

- **Datum:** 2026-12-22
- **Geprüfter Stand:** `main` nach PR #47 (`4790bcc`)
- **Umgebung:** nur lokal, Produktions-Build gegen die lokale Supabase (Storage v1.112.4) mit Suchindex im Arbeitsspeicher. Zwei kleine Prüfungen liefen gegen das echte Gemini, in eigenen Stores, die danach gelöscht wurden. Die laufende App und das Cloud-Projekt wurden nicht angegriffen.

## Ergebnis

Kein Weg führte an fremde Dateien, und kein PDF hat in der App Code ausgeführt oder etwas nachgeladen. Gefunden wurden vier Schwächen mit geringer Wirkung, drei behoben und eine zum Teil. Der Rest davon und drei weitere Punkte sind bewusst akzeptiert.

| Nr. | Fund | Schwere | Status |
| --- | --- | --- | --- |
| 1 | Die Prüfung endete nach der ersten Seite mit Text | niedrig | behoben, [`6f411bd`](https://github.com/mkj777/everlast-notebook/commit/6f411bd) |
| 2 | Löschen während eines Uploads konnte die Datei zurücklassen | niedrig | behoben, [`f58895b`](https://github.com/mkj777/everlast-notebook/commit/f58895b) |
| 3 | Ein riesiges Bild im PDF nimmt dem Browser fast 3 GB Speicher | niedrig | teilweise behoben, [`ab81bd4`](https://github.com/mkj777/everlast-notebook/commit/ab81bd4), [`024364a`](https://github.com/mkj777/everlast-notebook/commit/024364a), Rest akzeptiert |
| 4 | Eine lange Punktreihe im PDF friert den Tab beim Öffnen eines Zitats ein | niedrig | behoben, [`bb4c848`](https://github.com/mkj777/everlast-notebook/commit/bb4c848) |
| 5 | Verschachtelte Zeichenbefehle beschäftigen den Viewer, bis man ihn schließt | niedrig | akzeptiert |
| 6 | Ein angemeldeter Nutzer kann die Verarbeitung für andere verzögern | niedrig | akzeptiert |
| 7 | Löscht der Betreiber ein Konto in Supabase, bleiben Dateien und Stores liegen | Hinweis | akzeptiert |

Die Schwere ist gemeint wie in [Audit 1](audit-01-auth.md). Bei 3, 4 und 5 schadet sich der Nutzer selbst. Sie zählen trotzdem, weil er ein PDF oft von jemand anderem bekommt.

## Behoben

### 1. Die Prüfung endete nach der ersten Seite mit Text (niedrig)

- **Ort:** `src/modules/sources/infrastructure/pdf-worker.ts`
- **Szenario:** Der Server öffnet jedes PDF in einem eigenen Thread mit Grenzen für Zeit und Speicher. Er hörte aber auf, sobald eine Seite genug Text hatte. Eine Speicherbombe auf Seite 2 galt damit als geprüft und ging an Google und in den Viewer. Auch die Textmenge war nicht begrenzt, und danach rechnet Google das Indexieren ab.
- **Nachgestellt:** Ein PDF mit 3 KB, das auf Seite 2 zu 1 GB entpackt, wurde „bereit“. Die Kosten sind nur aus den Preisen abgeleitet, nicht ausprobiert.
- **Fix:** Der Server liest alle Seiten, mit denselben Grenzen wie bisher. Dazu kommen höchstens 3 Millionen Zeichen pro Datei und 100.000 pro Seite. Eine normale Seite hat rund 5.000. Für 46 Seiten dauert das Lesen 0,2 s. Schon hochgeladene Dateien werden nicht noch einmal geprüft.
- **Test:** `worker-pdf-reader.test.ts` mit `spaete-bombe.pdf` und `textflut.pdf`

### 2. Löschen während eines Uploads konnte die Datei zurücklassen (niedrig)

- **Ort:** `src/modules/sources/application/remove-sources.ts`
- **Szenario:** Beim Löschen einer Quelle verschwindet erst die Datei, dann die Zeile in der Datenbank. Kam der Upload genau dazwischen an, blieb die Datei liegen. Der Nutzer hielt sie für gelöscht, und sie zählte in keiner Grenze mehr. Beim Löschen eines Notebooks war der Fall schon bedacht.
- **Nachgestellt:** im Anwendungsfall mit einem Upload genau in dieser Lücke, nicht über das Netz.
- **Fix:** Ist die Zeile weg, löscht der Server die Datei ein zweites Mal. Ab dann nimmt der Storage nichts mehr an. Einen Upload, der gerade abschließt, wartet er dabei ab, denn Storage sperrt für beides denselben Platz.
- **Test:** `use-cases.test.ts` („deren Upload während des Löschens fertig wird“)

### 3. Ein riesiges Bild im PDF nimmt dem Browser fast 3 GB Speicher (niedrig)

- **Ort:** `src/components/pdf/pdfjs.ts`
- **Szenario:** Die Prüfung auf dem Server liest Text und entpackt keine Bilder. Ein einfarbiges Bild ist gepackt winzig, im Browser kostet es 4 Byte pro Pixel.
- **Nachgestellt:** Bei einem PDF mit 855 KB und einem Bild von 30.000 mal 30.000 Pixeln belegte der Tab in Chrome 2,9 GB. Auf dem Handy dürfte er abstürzen, das ist nicht geprüft.
- **Fix:** Der Viewer lässt Bilder mit mehr als 75 Millionen Pixeln weg. Ein Scan in A3 mit 600 dpi passt noch. Was größer als 16,7 Millionen Pixel ist, verkleinert er.
- **Akzeptierter Rest:** Die Grenze von 75 Millionen gilt nicht für die Maske eines Bildes, und pdf.js entpackt eine Maske immer ganz. In Chrome (headless, unter Linux) belegte eine Maske von 14.000 mal 14.000 Pixeln an einem Bild von 1 Pixel ohne die Verkleinerung rund 1,9 GB zusätzlich, mit ihr 0,7 GB. Bei 30.000 mal 30.000 waren es 4,4 und 2,8 GB. Eine winzige Datei kann den Tab also weiter zum Absturz bringen. Dagegen hilft nur ein eigener Eingriff in pdf.js, der bei jedem Update nachgezogen werden müsste. Das lohnt sich nicht: Betroffen ist nur der Tab, der die Datei öffnet. Server, andere Nutzer und gespeicherte Daten sind es nicht.
- **Test:** `tests/e2e/document.spec.ts` mit `bildbombe.pdf` und `maskenbombe.pdf`. Der zweite prüft, dass die Seite gezeichnet wird, nicht den Speicher.

### 4. Eine lange Punktreihe friert den Tab beim Öffnen eines Zitats ein (niedrig)

- **Ort:** `src/modules/conversation/domain/locate-citation.ts`
- **Szenario:** Um ein Zitat zu markieren, sucht der Browser seinen Text auf der Seite. Der reguläre Ausdruck für die Satzzeichen davor brauchte quadratisch viel Zeit.
- **Nachgestellt:** 90.000 Punkte vor dem zitierten Satz kosteten 6 s, 160.000 schon 13 s. In dieser Zeit reagiert die Seite nicht.
- **Fix:** Die Satzzeichen werden einzeln geprüft. Außerdem begrenzt Fund 1 jetzt den Text pro Seite.
- **Test:** `locate-citation.test.ts` („eine sehr lange Punktreihe“)

## Akzeptiert

### 5. Verschachtelte Zeichenbefehle beschäftigen den Viewer (niedrig)

Ein PDF mit 2 KB kann 100 Millionen Rechtecke zeichnen lassen. Die Seite wird nie fertig, und der Speicher des Tabs wächst um einige hundert MB pro Sekunde. Die App bleibt dabei bedienbar, und Schließen beendet die Arbeit sofort. Das hält ein Test mit `verschachtelt.pdf` fest. Eine Grenze dafür bietet pdf.js nicht. Der Server müsste jede Seite zur Probe zeichnen, das wäre selbst ein Angriffsweg.

**Nachtrag zu #51:** Die Übersicht zeigt seitdem die erste Seite jeder Datei. Auch sie zeichnet der Browser und nicht der Server, höchstens 5 s lang und höchstens dreimal pro Datei. Mit `verschachtelt.pdf` belegte Chrome dabei bis zum Abbruch nach 6 s rund 1,4 GB und lief danach normal weiter.

### 6. Ein angemeldeter Nutzer kann die Verarbeitung für andere verzögern (niedrig)

Ein Server liest höchstens zwei PDFs zugleich, damit der Speicher reicht. Vier Bomben vor einer harmlosen Datei hielten sie 10 s auf. Im schlimmsten Fall sind es 20 s je zwei Dateien, bei höchstens 100 Uploads pro Stunde und Nutzer. Wer zu lange wartet, bekommt „Verarbeitung abgebrochen“ und kann es wiederholen. Wie oft jemand wiederholt, ist nicht begrenzt. Konten legt nur der Betreiber an. Vor einer offenen Registrierung braucht es eine Warteschlange mit einem Anteil pro Nutzer.

### 7. Ein gelöschtes Konto lässt Dateien und Stores zurück (Hinweis)

Die App kann keine Konten löschen, das geht nur im Dashboard von Supabase. Dabei verschwinden alle Zeilen, aber weder die Dateien im Storage noch die Stores bei Google. Der Betreiber löscht deshalb zuerst die Notebooks des Nutzers in der App.

## Was geprüft wurde und in Ordnung war

| Bereich | Wie | Ergebnis |
| --- | --- | --- |
| Upload-URL | Token gelesen, für anderen Pfad, mit `..` im Pfad, zum Lesen und ein zweites Mal benutzt | gilt nur für einen Pfad und ohne Überschreiben. Die zwei Stunden legt Supabase fest. Nach dem Start der Prüfung, einem Fehler oder dem Löschen nimmt die Datenbank über sie nichts mehr an |
| Lese-URL | Token gelesen, für andere Datei und zum Hochladen benutzt | 120 s, nur diese Datei. Die App gibt sie nur für eigene, geprüfte Dateien heraus. Über die Storage-API kann ein Nutzer für seine eigenen Dateien auch selbst eine ausstellen, mit eigener Dauer |
| Fremde Pfade | hochladen, lesen, auflisten, verschieben und kopieren als anderer Nutzer | nichts davon geht (`data-isolation.test.ts`). Zu Storage-Meldungen siehe Fund 9 in Audit 1 |
| Größe | größer als angekündigt, ohne Längenangabe, als fortsetzbarer Upload, über 20 MB | abgelehnt, beim Storage und noch einmal auf dem Server |
| Typ | `text/html`, `application/pdf; text/html`, zwei Typen in einem Header, HTML mit der Endung `.pdf` | abgelehnt vom Storage oder an den ersten Bytes. Ausgeliefert wird jede Datei als PDF |
| Seitenzahl | 301 Seiten, `/Count` mit 2³¹, 1.000 Seiten mit `/Count 1` | die ersten beiden werden erkannt oder berichtigt. Versteckte Seiten zählt pdf.js nicht, zeigt sie aber auch nicht. Google hat sie in einer Stichprobe ebenfalls nicht gelesen, mit ehrlicher Seitenzahl schon |
| Bomben beim Parsen | 17 selbst erzeugte PDFs: mehrfach gepackt, tief verschachtelt, sich selbst aufrufend, riesige Zeichentabellen, Wörterbücher und Listen | der Server lief immer weiter, jede Datei bekam ein Ergebnis, die längste nach 12 s. Ein Thread darf 512 MB belegen, kurz waren es bis zu 750 MB mehr als vorher |
| Pfade im PDF | Name einer Zeichentabelle mit `../` | pdf.js lädt nur Namen aus seiner festen Liste. Der Thread bekommt keine Umgebungsvariablen und damit keine Schlüssel |
| Dateinamen | HTML und Zeichen, die die Schreibrichtung umdrehen | nur Text. Der Speicherpfad enthält den Namen nicht |
| PDF-Text in der Oberfläche | jede Ausgabe von Text, Zitat und Auszug gelesen | React oder der Textlayer von pdf.js geben alles als Text aus, nirgends als HTML |
| Aktive Inhalte im Viewer | JavaScript beim Öffnen, Link über die ganze Seite, Formular | nichts läuft, nichts wird geladen, kein Link ist klickbar (`document.spec.ts`) |
| Nur Geprüftes geht an Google | Ablauf gelesen, abgelehnte Dateien getestet | importiert wird genau das Objekt, das geprüft wurde, die Datei wird dazwischen nicht neu geladen. Abgelehnte Dateien werden gelöscht |
| Löschen bei Google | echter Import, dann Dokument und Store gelöscht | keine Dokumente mehr, der Store antwortet mit 404, keine Kopie in der Files API |
| Löschen während der Verarbeitung | vorhandene Tests gelesen und ausgeführt | Datei und Dokument werden danach aufgeräumt |
| Verlauf leeren | fremdes und erfundenes Notebook, Aufruf von einer anderen Subdomain | 404 und 404 ohne Änderung, 403 |

Eine CSP hätte keinen der Funde verhindert. Als zweite Schutzschicht für den Viewer ist sie trotzdem sinnvoll und gehört zu Audit 3.

**Was bleibt.** pdf.js und Google lesen dieselbe Datei mit verschiedenen Programmen. Ein PDF kann deshalb für Google etwas anderes enthalten als für unsere Prüfung. Die Grenze von 20 MB und die Prüfung der Zitate gelten davon unabhängig.

## Nicht geprüft

- PDF-Text als Anweisung an das KI-Modell, Abhängigkeiten, Security-Header und Deployment (Audit 3)
- Der Speicher auf Vercel. Gemessen wurde nur lokal unter Windows.
- Die Einstellungen des Buckets in der Cloud. Sie stehen als offener Punkt im PR zu diesem Bericht.
