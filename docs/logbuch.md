# Logbuch

Was beim Bauen schiefging oder zu entscheiden war, warum, und wie es gelöst ist. Das Neueste steht oben. Die ausführlichen Entscheidungen zur Technik stehen in [`docs/decisions`](decisions), die Funde der Audits in [`docs/security`](security).

Ein Eintrag nennt Problem, Ursache, Lösung und Beleg. ⭐ steht an Einträgen, die am besten zeigen, wie hier gearbeitet wird.

## 22.12.2026

### Neuladen am Handy warf einen aus dem Notebook

- **Problem:** Zitat antippen, mit „Zurück“ in den Chat, Seite neu laden: Statt des Notebooks erschien die Übersicht. Jedes Mal, aber nur am Handy. Gefunden hat es der letzte Durchgang durch die fertige App.
- **Ursache:** Das offene Dokument hat am Handy einen eigenen Eintrag im Verlauf, erkennbar an einer Marke. Bei „Zurück“ rendert der Router von Next.js, bevor unser Code davon erfährt. Dieser hielt das Dokument noch für offen und setzte die Marke auf den Eintrag des Notebooks. Nach dem Neuladen räumte die App den vermeintlichen Rest weg und ging einen Schritt zu weit zurück.
- **Lösung:** Beim Schließen verschwindet die Marke auch von dem Eintrag, auf dem man landet. Der erste Versuch, nur früher zuzuhören, half nicht: Der Router war immer noch schneller.
- **Warum es kein Test fand:** Zurück und Neuladen waren beide getestet, aber nie nacheinander.
- **Beleg:** `tests/e2e/mobile.spec.ts`, [PR #69](https://github.com/mkj777/everlast-notebook/pull/69)

### ⭐ Das richtige Zitat, aber die falsche Zeile

- **Problem:** Bei einer Rechnung nannte die Antwort einen Tippfehler in Position 5 und die Zahlungsfrist. Beide Zitate trugen die 1 und markierten nur die Überschrift „Rechnung Nr.“.
- **Ursache:** Das Modell nennt nur die Nummer eines Abschnitts mit rund 900 Zeichen, die Stelle darin sucht die App. Sie merkte sich pro Abschnitt nur eine Stelle, zählte jedes gemeinsame Wort gleich und trennte Sätze auch nach „Nr.“ und „5.“. Tabellen zerfielen so an der falschen Stelle.
- **Lösung:** Die App erkennt nummerierte Einträge und Tabellenzeilen. Ein Wort zählt weniger, wenn es an mehreren Stellen steht, und mehr, je näher es an der Ziffer steht. Beträge und wörtlich Zitiertes zählen doppelt. Gibt es kein gemeinsames Wort, gilt der ganze Abschnitt statt eines geratenen Satzes. Eine andere Stelle bekommt ihre eigene Ziffer. Prompt und Anfrage an Gemini sind unverändert.
- **Dabei gelernt:** Das Beispiel allein war schnell gelöst. Erst der Vergleich an den gespeicherten Antworten zeigte, was die ersten Fassungen verschlechterten: Ein Datum zählte als drei Wörter und zog Aussagen zur Überschrift „Protokoll vom 16. April 2026“, und bei Gleichstand entschieden Wörter wie „nicht“ und „oder“.
- **Beleg:** `excerpt.test.ts`, `citations.test.ts`, `tests/e2e/document.spec.ts` mit einer erfundenen Rechnung, Zahlen und Beispiele im PR zu [#78](https://github.com/mkj777/everlast-notebook/issues/78)

### Zurück im Notebook stürzte die Seite ab

- **Problem:** Notebook mit offenem PDF verlassen, in der Übersicht wieder anklicken: „Die Seite ließ sich nicht laden“. Nach dem Neuladen ging es. Aufgefallen ist es beim Ausprobieren der fertigen App, in den Logs des Servers stand kein Fehler.
- **Ursache:** Mit `cacheComponents` wirft Next.js eine verlassene Seite nicht weg, sondern versteckt sie. Der Stand bleibt, aber alle Effekte räumen auf, und dabei schließt sich das PDF. Beim Zurückkommen las die Ansicht aus dem geschlossenen PDF.
- **Lösung:** Die Dokument-Ansicht beginnt nach jedem Ausflug neu, lädt das PDF noch einmal und springt wieder zum offenen Zitat.
- **Warum es kein Test fand:** Öffnen, Schließen und Neuladen waren getestet, das Weggehen mit offenem Dokument nicht.
- **Beleg:** `tests/e2e/document.spec.ts`, [PR #80](https://github.com/mkj777/everlast-notebook/pull/80)

### Die Anmeldung war die einzige Seite aus einer anderen App

- **Problem:** Landingpage und Übersicht liegen offen auf dem schwarzen Grund. Dazwischen lag die Anmeldung mit zwei grauen Kästen und ohne Kopfzeile. Prüfer sehen genau diese drei Seiten zuerst.
- **Ursache:** Sie ist älter als der gemeinsame Rahmen, und das Design-System nahm sie ausdrücklich davon aus.
- **Lösung:** Sie bekommt den Rahmen und den Aufbau der Landingpage, an der Stelle des Bildes steht das Zeichen. Es verbindet die drei Seiten: Es wächst aus der Kopfzeile der Landingpage heraus und wandert nach dem Anmelden in die der Übersicht.
- **Dabei gelernt:** Der Browser bewegt bei so einem Übergang Bilder, nicht die Zeichnung. Beim Verkleinern muss das alte Bild fliegen, beim Vergrößern das neue, sonst ist das Zeichen unterwegs unscharf. Deshalb gibt es zwei Klassen, `mark` und `mark-grow`.
- **Verworfen:** kleines Zeichen, Überschrift und Formular auf einer Achse in der Mitte. Das war ruhiger, sah aber aus wie viele andere Anmeldeseiten.
- **Beleg:** Bilder beider Varianten in [PR #71](https://github.com/mkj777/everlast-notebook/pull/71#issuecomment-7963182485), `tests/e2e/login.spec.ts`, `tests/e2e/motion.spec.ts`

### Eine Adresse, zwei Seiten

- **Problem:** `/` zeigt ohne Anmeldung die Landingpage, mit Anmeldung die Notebooks. Im ersten Versuch fragte die Seite selbst, wer da ist. Danach blieb beim Zurückgehen aus einem Notebook kurz die alte Seite stehen, statt dass sofort die Übersicht erschien.
- **Ursache:** Die Seite wartete auf die Session, bevor sie irgendetwas zeigen konnte. Vorher kam ihr Rahmen sofort und nur die Liste später.
- **Lösung:** Der Proxy kennt die Session schon und wählt die Seite aus. Die Adresse bleibt `/`, die Startseite ist unverändert, und die Landingpage steckt in keiner Antwort an Angemeldete.
- **Beleg:** Aufgefallen ist es einem alten Test (`tests/e2e/overview.spec.ts`), neu ist `tests/e2e/landing.spec.ts`

### Jede Ansicht für sich war richtig, zusammen passten sie nicht

- **Problem:** Das Profil saß auf der Startseite oben rechts, im Notebook unten links und fehlte auf dem Handy im Chat. Dort sah man auch weder den Namen des Notebooks noch den Weg zurück. Ein Papierkorb stand für drei verschiedene Dinge.
- **Ursache:** Jede Ansicht entstand in einem eigenen Issue und hielt sich an das Design-System. Das regelte aber nur Einzelteile. Was in jeder Ansicht am selben Platz steht, stand nirgends.
- **Lösung:** Ein gemeinsamer Rahmen: links, wo man ist und wie man zurückkommt, rechts Hinzufügen und Profil. Dazu eine Tabelle, welches Icon wofür steht. Vor dem Umbau lag ein Vorschlag mit Bildern jeder Ansicht vor, entschieden wurde Punkt für Punkt.
- **Verworfen:** Der Vorschlag machte auch die Flächen brauner. Max gefielen die bisherigen Farben besser, also blieben sie.
- **Beleg:** [Vorschlag in #53](https://github.com/mkj777/everlast-notebook/issues/53#issuecomment-7957756311), [PR #70](https://github.com/mkj777/everlast-notebook/pull/70)

### Die Kennzahlen hätten sich leicht verdoppelt

- **Problem:** Das README soll zeigen, wie viel Arbeit der Agenten hier drinsteckt. Einfach alle Transkripte zusammenzuzählen ergibt zu viel.
- **Ursache:** Mehrere Konfigurationsordner zeigen auf dieselben Dateien, fortgesetzte Sessions kopieren ihren alten Verlauf, und eine Antwort steht in mehreren Zeilen, jede mit allen Tokens.
- **Lösung:** Jede Datei, jeder Eintrag und jede Anfrage zählt einmal. Als Gegenprobe dient die Kostensumme, die Claude Code selbst pro Session führt: Sie lag für 45 Sessions bei 245 $, unsere für 48 bei 253 $.
- **Beleg:** `tests/scripts/stats.test.ts`, [PR #69](https://github.com/mkj777/everlast-notebook/pull/69)

### Die Grenzen zählten nicht das, was sie begrenzen sollten

- **Problem:** Das Review von PR #67 fand drei Lücken. Japanischer Text brauchte 8 KB pro Abschnitt statt 2,8 KB und hätte die Datenbank über 500 MB bringen können. Ein PDF konnte 18-mal so viel Text an Google schicken, wie gezählt wurde. Und war kein Platz mehr, bezahlte jedes Öffnen eines alten Notebooks dieselben Vektoren neu.
- **Ursache:** Abschnitte wurden in Zeichen gemessen, gezählt wurde nur das Gezeichnete, und der Platz fiel erst beim Speichern auf.
- **Lösung:** Abschnitte und Text zählen in Bytes, pro Seite gilt das Größere aus Gezeichnetem und Text, und vor dem Nachholen fragt die App, ob noch Platz ist. Danach nachgeprüft: Bei 100 von 100 Fragen wählt die Suche weiter alle nötigen Seiten aus.
- **Beleg:** `passages.test.ts`, `worker-pdf-reader.test.ts`, `ask-question.test.ts`, [PR #67](https://github.com/mkj777/everlast-notebook/pull/67)

### Das Bild der ersten Seite zeichnet der Browser, nicht der Server

- **Problem:** Die Übersicht soll die erste Seite jeder Datei zeigen. Naheliegend wäre, sie beim Verarbeiten auf dem Server zu zeichnen.
- **Warum nicht:** Der Server liest fremde PDFs bisher nur, Bilder entpackt er nicht. Zum Zeichnen bräuchte er eine weitere Bibliothek mit nativem Code, und Audit 2 nennt genau das einen Angriffsweg: Eine Datei mit 2 KB kann endlos zeichnen lassen, und das träfe alle.
- **Lösung:** Der Browser hat pdf.js für den Viewer schon dabei. Er zeichnet das Bild, sobald der Server die Datei geprüft hat, und schickt ein JPEG mit höchstens 64 KB. Schlimmstenfalls schadet eine präparierte Datei nur dem Tab dessen, der sie hochgeladen hat. Nach 5 Sekunden bricht er ab, nach drei Versuchen bleibt es beim Icon.
- **Nebenbei gelöst:** Dateien von früher brauchen kein Skript. Fehlt ein Bild, zeichnet es der nächste Besuch der Übersicht.
- **Ablage in der Datenbank statt im Storage:** Dort verschwindet es von selbst mit Datei, Notebook und Konto. Im Storage bliebe es beim Löschen eines Kontos liegen, wie heute die PDFs (Audit 2, Fund 7). Der Preis ist Platz: höchstens 1.200 Bilder und 80 MB, pro Konto die Hälfte.
- **Beleg:** `tests/integration/covers.test.ts`, `tests/e2e/covers.spec.ts`, [#51](https://github.com/mkj777/everlast-notebook/issues/51)

### ⭐ Erst die fertige Suche, dann gezielt eine eigene

- **Problem:** Bei Fragen über mehrere Dateien fehlten Belege, oder die App antwortete gar nicht. „Was haben die beiden gemeinsam?“ gelang nur manchmal.
- **Ursache:** Gemini File Search liefert pro Frage nur wenige Abschnitte, meist aus zwei oder drei Dateien. Weder andere Einstellungen noch ein anderer Prompt änderten das.
- **Warum nicht gleich selbst gebaut:** Für einzelne Dateien reichte die fertige Lösung, das war am ersten Tag gemessen. Sie steckte hinter einem Interface, und der Ausweg stand schon in der Entscheidung von damals.
- **Erst messen, dann bauen:** Die Bedingungen standen vorher fest, zum Beispiel mindestens 90 % vollständig belegt bei jeder Größe bis 30 Dateien. Fragen zum Einstellen und zum Messen waren getrennt.

  | | File Search | eigene Suche |
  | --- | --- | --- |
  | alle nötigen Dateien belegt | 40 von 45 | 47 von 47 |
  | davon Handbuch mit 300 Seiten | 1 von 3 | 3 von 3 |
  | davon 20 Dateien | 7 von 10 | 11 von 11 |
  | Fehlendes und Themenfremdes abgelehnt | 9 von 9 | 9 von 9 |
  | Kosten pro Frage | rund 0,2 Cent | 0,33 Cent |

- **Lösung:** Jede Datei liegt in Abschnitten mit Vektoren in Postgres. Das Modell bekommt die passenden nummeriert und zitiert die Nummer. Datei und Seite kennt der Server, das Modell kann sie nicht erfinden.
- **Was nicht besser wurde:** Bei 3 bis 10 Dateien war File Search schon genauso gut. Eine Frage kostet jetzt gut die Hälfte mehr. „Should I accept this offer?“ zum deutschen Angebot kommt weiter auf Deutsch.
- **Verworfen, weil es nichts brachte:** eine zusätzliche Suche nach Stichwörtern, das neuere Embedding-Modell und mehr Text pro Frage.
- **Nebenbei gelöst:** Der offene Rest beim Schutz vor teuren PDFs. Google bekommt nur noch Text, den wir vorher gezählt haben.
- **Beleg:** [ADR 001](decisions/001-retrieval.md#eigene-suche-22122026-63), [#63](https://github.com/mkj777/everlast-notebook/issues/63), [PR #67](https://github.com/mkj777/everlast-notebook/pull/67)

### Eine neue Grenze war selbst eine Lücke

- **Problem:** Die Abschnitte für die Suche brauchen Platz, und bei 500 MB schaltet Supabase die Datenbank auf „nur lesen“. Die erste Fassung ließ deshalb 130.000 Abschnitte für alle zusammen zu.
- **Beim Nachrechnen gefunden:** Ein einziges Konto hätte diese Grenze mit rund 40 sehr textreichen PDFs füllen und alle anderen am Hochladen hindern können. „Erneut versuchen“ hätte dann jedes Mal neue Vektoren bezahlt, ohne als Upload zu zählen. Und von einer Datei, die nicht mehr ganz hineinpasste, blieb der Anfang liegen.
- **Lösung:** Ein Konto bekommt höchstens die Hälfte. Fehlt der Platz, muss die Datei neu hochgeladen werden, und von ihr bleibt nichts liegen.
- **Beleg:** `tests/integration/passages.test.ts`, [PR #67](https://github.com/mkj777/everlast-notebook/pull/67)

### Previews verbrauchten das Limit für die echte App

- **Problem:** Nach dem Merge von PR #67 ging die neue Version nicht live. Vercel lehnte das Deployment ab, für 24 Stunden.
- **Ursache:** Der Gratis-Tarif erlaubt 100 Deployments am Tag. Jeder Push jedes Agenten baute eine Preview, und mit mehreren Agenten gleichzeitig war das Limit am Abend erreicht. Die Previews selbst brauchte niemand (siehe „Previews zeigen einen Serverfehler, mit Absicht“).
- **Lösung:** Das Projekt ist in ein vorhandenes Team mit Pro-Tarif umgezogen, samt Domain und Variablen und ohne Ausfall. Damit ging die neue Version zwölf Minuten nach dem Merge live. Dazu baut nur noch `main` bei Vercel. Ob ein Branch baut, prüft die CI, die läuft ohnehin bei jedem Push.
- **Beleg:** `vercel.json`, [Limits von Vercel](https://vercel.com/docs/limits)

### Die Handy-Tests waren grün, die App in Safari aber nicht

- **Problem:** Beim Drehen des Handys rutschte die zitierte Stelle in Safari aus dem Bild. In Chrome blieb sie stehen, und nur dort laufen die Tests der CI.
- **Ursache:** Der Viewer merkt sich, wo man liest, und stellt es nach dem Drehen wieder her. Safari meldet vorher noch ein Scrollen, und das überschrieb die gemerkte Stelle.
- **Lösung:** Ein Scrollen zählt erst wieder, wenn die neue Breite verarbeitet ist. Gefunden hat es ein zweiter Durchlauf derselben Tests in WebKit, der Engine von Safari.
- **Was bleibt:** WebKit läuft nicht in der CI. Es verwirft die sicheren Cookies des Logins ohne HTTPS, deshalb ging es nur gegen den Dev-Server. Die Tastatur von iOS lässt sich gar nicht emulieren, ein Test spielt nur ihre Meldungen nach.
- **Beleg:** [PR #64](https://github.com/mkj777/everlast-notebook/pull/64)

### Der Fixer pushte, was er nie geprüft hatte

- **Problem:** Nach einem Review behebt ein Fixer die Funde. In mehreren PRs meldete er, dass `pnpm` fehlt, und pushte seine Änderungen ungeprüft. Danach läuft kein Review mehr.
- **Ursache:** Auf seinem Runner ist nichts installiert, mit Absicht: Dort liegt das Claude-Token, und Code aus dem PR könnte es lesen.
- **Lösung:** Ein eigener Runner ohne Secrets führt `scripts/check.sh` mit den Änderungen aus. Nur wenn das klappt, werden sie gepusht. Das kostet je Durchlauf rund fünf Minuten.
- **Nebenbei gefunden:** Der Runner des Fixers bekam `FIXER_TOKEN` zu sehen, weil ein Schritt dort nur abfragte, ob es gesetzt ist. Das prüft jetzt ein Job ohne Modell.
- **Beleg:** [#41](https://github.com/mkj777/everlast-notebook/issues/41), Tests in `.github/scripts/fixer.test.sh`

### Zwei deutsche Sätze kippten die Sprache

- **Problem:** Mit der Zusammenfassung als Überblick beantwortete die KI englische Fragen öfter auf Deutsch. Richtig beantwortete Einschätzungen fielen von 23 auf 21 von 26. Außerdem bekamen englische Dateien eine deutsche Zusammenfassung.
- **Ursache:** Der Satz, der den Überblick einleitet, und der Auftrag zum Zusammenfassen waren deutsch. Das wog schwerer als die Sprache der Frage oder der Datei.
- **Lösung:** Beide Texte sind jetzt englisch. Danach kam die Zusammenfassung in 30 von 30 Versuchen in der Sprache der Datei, und Einschätzungen lagen bei 24 von 26. Eine englische Frage zum deutschen Angebot beantwortet das Modell weiter auf Deutsch.
- **Beleg:** [ADR 001](decisions/001-retrieval.md#überblick-über-die-dateien-22122026-59), [PR #62](https://github.com/mkj777/everlast-notebook/pull/62)

### ⭐ Der Schutz vor teuren PDFs brauchte drei Anläufe

- **Problem:** Google rechnet das Indexieren nach Textmenge ab, und Text lässt sich in einem PDF stark packen. Eine Datei mit 20 MB konnte rechnerisch 4 bis 5 $ kosten.
- **Anlauf 1, Audit 2:** Eine Grenze von 3 Millionen Zeichen pro Datei. Gezählt wurde nur Text im sichtbaren Bereich der Seite.
- **Anlauf 2, Audit 3:** Eine Testdatei mit einer Million Zeichen, die meisten unterhalb des Seitenrands, kam weiter durch, und Google indexierte auch diesen Text. Seitdem zählt jedes Zeichen, das die Seite zeichnet.
- **Anlauf 3, Review:** Die genauere Zählung lehnte Karten und Pläne ab, weil pdf.js dabei auch jede Linie sammelte. Ein kleiner Patch an pdf.js überspringt die Linien. Ohne ihn dauerte die Prüfung von 300 solchen Seiten 22 statt 3 Sekunden.
- **Was blieb:** Mit einer absichtlich kaputten Schrift ließ sich die Zählung noch umgehen. Das zu schließen hätte geheißen, auch echte PDFs mit kleinen Fehlern abzulehnen. Mit der eigenen Suche (#63) ist es erledigt, denn Google bekommt nur noch den gezählten Text.
- **Beleg:** [Audit 2, Fund 1](security/audit-02-uploads.md), [PR #58](https://github.com/mkj777/everlast-notebook/pull/58), [PR #56](https://github.com/mkj777/everlast-notebook/pull/56)

### Zwei Agenten bauten gleichzeitig dieselbe Grenze

- **Problem:** Audit 2 und Audit 3 liefen parallel. Beide begrenzten die Textmenge pro PDF, jeder auf seine Art, und die Branches passten in fünf Dateien nicht mehr zusammen.
- **Ursache:** Die Aufträge trennten die Themen, aber Kosten durch große PDFs gehören zu beiden.
- **Lösung:** Vor dem Mergen alle offenen Branches probeweise zusammengeführt und den Konflikt so gefunden. Der zweite Agent übernahm die Lösung des ersten und behielt nur, was dort fehlte.
- **Beleg:** [PR #56](https://github.com/mkj777/everlast-notebook/pull/56)

### ⭐ Der Chat lehnte Fragen nach einer Meinung ab

- **Problem:** Beim ersten Test in der Live-App kam auf „Wie findest du die Testaufgabe?“ die Antwort „Dazu steht nichts in deinen Dateien“. Auf „Siehst du eine Datei?“ kam eine Antwort mit Zitat. Die Datei war also lesbar, aber die App wirkte, als könnte sie nicht damit arbeiten.
- **Ursache:** Der Prompt erlaubte nur Antworten, die in den Quellen stehen. Das verhindert Erfundenes, aber eine Meinung steht nie wörtlich in einem PDF. Außerdem weiß das Modell vor einer Frage nicht, was im Notebook liegt. „Was ist daran am schwierigsten?“ hat für es keinen Bezug.
- **Gemessen statt geraten:** Mehr Denkzeit und ein größeres Modell änderten nichts, je 0 von 2. NotebookLM beantwortete dieselbe Frage zum selben PDF und zeigt nach dem Hochladen eine Zusammenfassung. Der Verdacht, dass sie auch dem Modell als Kontext dient, ließ sich für unsere App prüfen:

  | „Was ist daran am schwierigsten?“ | beantwortet |
  | --- | --- |
  | bisheriger Prompt | 0 von 2 |
  | bisheriger Prompt mit Zusammenfassung | 0 von 2 |
  | neuer Prompt | 0 von 3 |
  | neuer Prompt mit Zusammenfassung | 3 von 3, mit Zitaten |

- **Lösung:** Der Prompt trennt Tatsachen von Einschätzungen. Tatsachen kommen weiter nur aus den Dateien. In der größeren Messung stiegen beantwortete Einschätzungen von 2 auf 23 von 26, fehlende Tatsachen lehnt das Modell weiter jedes Mal ab. Die Zusammenfassung kam danach als eigenes Feature.
- **Mit Zusammenfassung, gemessen in #59:** Kurze Fragen mit Bezug wie „Fass das kurz zusammen“ gelingen in 12 statt 10 von 12 Fällen, fehlende Tatsachen und fremde Themen lehnt das Modell weiter jedes Mal ab. Fragen zu mehreren Dateien wurden nicht besser, 3 statt 4 von 6: Es beschreibt alle Dateien, belegt aber nicht jede. Vergleiche wie „Was ist aufwendiger, der Login oder die Zitate?“ bleiben ohne Antwort.
- **Verworfen:** ein teureres Modell, und eine zusätzliche Anfrage, die jede Frage erst einordnet. Beides kostet mehr und war nach den Messwerten nicht nötig.
- **Beleg:** [#55](https://github.com/mkj777/everlast-notebook/issues/55), [PR #57](https://github.com/mkj777/everlast-notebook/pull/57), [#59](https://github.com/mkj777/everlast-notebook/issues/59), [PR #62](https://github.com/mkj777/everlast-notebook/pull/62)

### Ein Fixer führte nebenbei eine neue Regel ein

- **Problem:** Das Review fand zu Recht eine Lücke in der Beschreibung der Migrationen. Der Fixer schloss sie mit einer Regel, nach der jede Migration einen eigenen PR braucht. Das hätte jede Änderung an der Datenbank auf zwei PRs verteilt.
- **Lösung:** Beim Gegenlesen aufgefallen und abgeschwächt: Ein eigener PR ist nur nötig, wenn der neue Code nicht kurz ohne die Migration auskommt. Was Agenten ändern, wird gelesen, auch wenn alle Checks grün sind.
- **Beleg:** [PR #52](https://github.com/mkj777/everlast-notebook/pull/52)

### Das PRD zeigte nicht, was fertig ist

- **Problem:** Haken gab es nur bei einer von 22 Stories, obwohl die meisten fertig waren.
- **Ursache:** In keinem Auftrag stand, wer sie setzt.
- **Lösung:** Alle 125 Kriterien mit Code, Tests und PRs abgeglichen, 107 waren erfüllt. Seitdem setzt der PR die Haken, der die Story umsetzt. Die Regel steht in `CLAUDE.md`.
- **Beleg:** [PR #52](https://github.com/mkj777/everlast-notebook/pull/52)

### Migrationen mussten von Hand in die Cloud

- **Problem:** Jeder Merge auf `main` geht sofort live. Die Migration dazu musste vorher jemand von Hand einspielen, sonst wäre der neue Code auf die alte Datenbank getroffen.
- **Lösung:** Die GitHub-Integration von Supabase statt einer eigenen Pipeline. Beim ersten Einsatz war die Migration gut eine Minute nach dem Merge angewendet.
- **Beleg:** [PR #50](https://github.com/mkj777/everlast-notebook/pull/50), Abschnitt „Deployment“ im [README](../README.md#deployment)

### ⭐ Ein Unbekannter hätte allen den Login sperren können

- **Problem:** Im ersten Security Audit gefunden und nachgestellt: Wer ohne Konto viele Anfragen mit erfundenen Session-Cookies schickte, sperrte damit den Login für alle.
- **Ursache:** Supabase begrenzt Anmeldungen pro IP-Adresse und sah für alle Nutzer nur die unseres Servers.
- **Lösung:** Der Server gibt die IP des Nutzers weiter. Supabase glaubt sie nur zusammen mit dem geheimen Schlüssel.
- **Beleg:** [Audit 1, Fund 1](security/audit-01-auth.md), [PR #48](https://github.com/mkj777/everlast-notebook/pull/48)

### Vom Gratis-Tarif zu Gemini mit Abrechnung

- **Problem:** Der Gratis-Tarif erlaubt 15 Anfragen pro Minute für alle zusammen. Testen mehrere Prüfer gleichzeitig, laufen sie in das Limit.
- **Entscheidung:** Abrechnung einschalten, eine Antwort kostet 0,1 bis 0,2 Cent. Eigene Grenzen pro Nutzer und für alle bleiben als Schutz vor Missbrauch. Ein leeres Guthaben bekommt eine eigene Fehlermeldung.
- **Beleg:** [ADR 002](decisions/002-llm-provider.md), [PR #50](https://github.com/mkj777/everlast-notebook/pull/50)

### Previews zeigen einen Serverfehler, mit Absicht

- **Problem:** Jede Vorschau eines Pull Requests auf Vercel antwortete mit „Internal Server Error“.
- **Ursache:** Previews bekommen keine Umgebungsvariablen. Sonst hätte jeder Branch Zugang zur echten Datenbank.
- **Entscheidung:** So lassen. Die Preview belegt den Build, angesehen wird eine Änderung lokal mit Beispieldaten. Seit dem Abend des 22.12. gibt es keine Previews mehr, siehe oben.
- **Beleg:** Abschnitt „Deployment“ im [README](../README.md#deployment)

### ⭐ Ein Halbsatz im Prompt kostete die Zitate

- **Problem:** Bei 3 von 13 Testfragen fehlte jedes Zitat, obwohl die Antwort stimmte.
- **Ursache:** Der Zusatz „Schreibe ohne Markdown“. Vorgaben zur Form lassen das Modell seine Belege vergessen.
- **Lösung:** Das Modell schreibt, wie es will, und die App räumt die Formatierung weg. Fehlen trotzdem alle Zitate, fragt sie genau einmal nach. Jede Änderung am Prompt wird seitdem mit `scripts/eval` nachgemessen.
- **Beleg:** [ADR 001](decisions/001-retrieval.md), [PR #44](https://github.com/mkj777/everlast-notebook/pull/44)

### Die ersten Entwürfe der Oberfläche überzeugten nicht

- **Problem:** Zwei Fassungen fielen durch: eine helle, und eine mit Holz und Papierfächern, die zu speziell und umständlich war.
- **Lösung:** Elf Seiten bekannter Marken verglichen und daraus prüfbare Regeln gemacht, zum Beispiel wo kräftiges Grün stehen darf. Die Regeln gelten für jeden Agenten.
- **Beleg:** [Design-System](design-system.md), [PR #28](https://github.com/mkj777/everlast-notebook/pull/28)

## 21.12.2026

### Strukturierte Ausgabe und Zitate vertragen sich nicht

- **Problem:** Mit einem festen JSON-Format zitierte das gewählte Modell nur bei 1 von 13 Fragen die richtige Seite. Als Text waren es 12 bis 13.
- **Lösung:** Normaler Text mit den Zitaten von File Search, dazu ein festes Codewort für „keine passende Stelle“.
- **Beleg:** [ADR 001](decisions/001-retrieval.md), [PR #24](https://github.com/mkj777/everlast-notebook/pull/24)

### Fertige Suche statt eigener RAG-Pipeline

- **Frage:** PDFs selbst zerlegen, Embeddings berechnen und in Postgres suchen, oder Gemini File Search nutzen?
- **Entscheidung:** File Search. Was es gut gibt, bauen wir nicht neu. Die Suche steckt hinter einem Interface und bleibt austauschbar. Vor dem Bauen wurde gemessen, ob sie reicht: drei PDFs, 16 Fragen. Einen Tag später reichte sie für viele Dateien nicht mehr, siehe [oben](#-erst-die-fertige-suche-dann-gezielt-eine-eigene).
- **Beleg:** [ADR 001](decisions/001-retrieval.md), [PR #24](https://github.com/mkj777/everlast-notebook/pull/24)

### KI-Anbieter: erst Mistral, dann Gemini

- **Frage:** Welcher Anbieter reicht mit einem kleinen Tarif für Antworten und Suche?
- **Entscheidung:** Gemini. Bei Mistral war unklar, ob der kostenlose Modus die API überhaupt einschließt, und er erlaubte nur eine Anfrage pro Sekunde.
- **Beleg:** [ADR 002](decisions/002-llm-provider.md), [PR #13](https://github.com/mkj777/everlast-notebook/pull/13)
