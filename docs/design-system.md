# Design-System

Regeln für jede Oberfläche der App. Die Werte stehen in den [Design-Tokens](design-tokens.md). Wie alles zusammen aussieht, zeigt die Musterseite: `pnpm dev` starten, `/dev/tokens` öffnen. Dort lässt sich die App-Ansicht ausprobieren, darunter steht jede Basis-Komponente in ihren Zuständen.

## Idee

Drei Bereiche nebeneinander: Dateien, Chat, Dokument. Der Aufbau ist vertraut, damit niemand ihn lernen muss. Drei Dinge machen ihn aus:

- **Dateien liegen da wie Dateien.** Kacheln mit großem Icon statt einer Liste. Man sieht, was in die Antworten einfließt.
- **Belege stehen unter jeder Antwort.** Man prüft sie, ohne das Dokument zu öffnen.
- **Grün führt zur Quelle.** Marke, Beleg und markierte Stelle tragen dieselbe Farbe und dieselbe Ziffer.

Alles andere tritt zurück: warmes Schwarz, eine Schrift, keine Kulisse. Zwei frühere Fassungen sind verworfen: eine helle, weil die App dunkel und warm sein soll, und eine mit Holz und Papierfächern, weil sie zu speziell und zu umständlich war.

## Regeln

Sie stammen aus einem Vergleich von elf Seiten am 21.12.2026 (Henge, Vipp, Buster + Punch, Poliform, Vitsœ, Teenage Engineering, McIntosh, Bang & Olufsen, Leica, Ableton, Linear). Dazu kommen Linears Bericht [A calmer interface](https://linear.app/now/behind-the-latest-design-refresh), Vercels [Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines) und die Design-Skills [Hallmark](https://github.com/Nutlope/hallmark), [interface-design](https://github.com/Dammyjay93/interface-design) und [nothing-design](https://github.com/dominikmartn/nothing-design-skill).

| Beobachtung | Regel hier |
| --- | --- |
| Farbe sitzt auf kleinen Flächen: roter Punkt bei Leica, rote Knöpfe bei Teenage Engineering | Kräftiges Grün gibt es nur an Zitaten, an der Hauptaktion und als Rahmen um das, was offen ist oder den Fokus hat. Der Knopf zum Senden wird erst grün, wenn etwas im Feld steht |
| Vier bis 63 Wörter pro Bildschirmhöhe bei Teenage Engineering, Vipp, Henge und Linear | Jedes Wort braucht einen Grund, siehe [Text](#text) |
| Linear: Struktur spürt man, man sieht sie nicht | Bereiche trennen sich durch Helligkeit und 8 px Abstand, nicht durch Linien |
| Linear richtet Beschriftungen, Symbole und Buttons streng aneinander aus | Kopfzeilen sind 60 px hoch, Kacheln und Papier beginnen auf derselben Höhe |
| Höhe heißt im Dunklen heller, nicht mehr Schatten (Hallmark, interface-design) | `canvas`, `surface`, `surface-raised`, `surface-hover`. Schatten hat nur, was über der Seite schwebt |
| Was man bedienen kann, muss so aussehen (Web Interface Guidelines) | Bedienbares liegt auf `surface-raised` oder hat einen Rahmen. Buttons sind beschriftet, Symbole allein stehen nur für Schließen, Entfernen, Senden und Blättern |

Daran erkennt man einen Verstoß:

- mehr als ein gefüllter grüner Button pro Bereich
- Farbe, die nichts bedeutet, dazu Verläufe, Leuchten, Glas
- eine dritte Fläche in einer Kachel
- Versalien, eine kleine Zeile über einer Überschrift, ein farbiger Strich am linken Rand
- ein Bedienelement, das man erst durch Ausprobieren findet

## Flächen

| Fläche | Token | Wo |
| --- | --- | --- |
| Grund | `canvas` | Hinter den Bereichen, sichtbar in den Abständen |
| Bereich | `surface rounded-panel` | Dateien, Chat, Dokument, Dialog, Login |
| Element | `surface-raised rounded-control` | Kachel, Feld, Standardbutton. Unter der Maus `surface-hover` |
| Papier | `paper rounded-paper` | Seite des geöffneten Dokuments. Was darauf steht, steht so in der Datei |

**Weiße PDF-Seiten** wirken in einer dunklen App grell. Der Viewer legt sie deshalb mit `mix-blend-multiply` auf `bg-paper`. Weiß wird dadurch wärmer und etwas dunkler, Schrift bleibt schwarz.

## Layout

| Breite | Aufteilung |
| --- | --- |
| ab 375 px | Ein Bereich zur Zeit, oben die Tabs „Dateien“ und „Chat“. Ein Dokument füllt den Bildschirm, das Kreuz führt zurück zum Chat |
| `tablet`, ab 768 px | Zwei gleich breite Bereiche. Der Chat bleibt stehen, daneben liegen Dateien oder Dokument |
| `desktop`, ab 1200 px | Dateien (`rail`), Chat und Dokument. Ist keines offen, bekommt der Chat den Platz, sein Text bleibt in der Lesespalte (`reading`) |

```text
375 px              768 px, Dokument zu     1200 px, Dokument offen
┌────────┬────────┐ ┌──────────┬──────────┐ ┌────────┬──────────┬──────────┐
│Dateien │  Chat  │ │ Titel  + │    Frage │ │ Titel +│    Frage │ Name ˄˅ ×│
├────────┴────────┤ │ ┌──┐┌──┐ │ Antwort 1│ │┌──┐┌──┐│ Antwort 1│ ┌──────┐ │
│           Frage │ │ └──┘└──┘ │ ┌──────┐ │ │└──┘└──┘│ ┌──────┐ │ │      │ │
│ Antwort 1       │ │ ┌──┐┌──┐ │ │Beleg │ │ │┌──┐┌──┐│ │Beleg │ │ 1 ▓▓▓▓ │ │
│ [1 Beleg      ] │ │ └──┘└──┘ │ └──────┘ │ │└──┘└──┘│ └──────┘ │ │      │ │
│ [ Feld       ↑] │ │          │ [Feld  ↑]│ │        │ [Feld  ↑]│ │      │ │
└─────────────────┘ └──────────┴──────────┘ └────────┴──────────┴─┴──────┴─┘
```

- Jeder Bereich scrollt für sich, das Eingabefeld bleibt unten. Höhen rechnen mit `dvh`, das gleicht die Leisten des Browsers aus. Die Bildschirmtastatur verkleinert `dvh` nicht, deshalb wird das Eingabefeld mit offener Tastatur eigens geprüft.
- Kein waagerechtes Scrollen. Rasterspalten sind `minmax(0, 1fr)` (`grid-cols-1`), lange Dateinamen brechen in der Kachel um und werden in der Kopfzeile gekürzt.
- Abstände zwischen Geschwistern kommen aus `gap` am Elternelement. Je weiter zwei Dinge auseinandergehören, desto größer: 8 px zwischen Belegen, 16 px zwischen Frage und Antwort, 40 px zur nächsten Frage.

## Dateien

- **Kachel:** Icon, Name, darunter Format und Umfang. Zwei nebeneinander. Die ganze Kachel öffnet die Datei.
- **Icon:** Ein Blatt mit farbigem Band, darauf `PDF`, `DOCX`, `MD` oder `TXT`. Die Farben sind die gewohnten: PDF rot, Word blau, die anderen neutral.
- **Hinzufügen:** Steht beschriftet neben dem Titel des Notebooks und bleibt auch bei vielen Dateien sichtbar. Dateien lassen sich auf die ganze Seite ziehen, der Bereich bekommt dabei einen Rahmen in `accent`.
- **Entfernen:** Papierkorb in der Ecke der Kachel, bei Maus und Fokus. Auf Touchgeräten und bei einer fehlgeschlagenen Datei ist er immer da. Vor dem Löschen fragt die App nach.
- **Formate:** Hochladen lassen sich vorerst nur PDFs. Word, Markdown und Text sind gestaltet und kommen mit [#32](https://github.com/mkj777/everlast-notebook/issues/32). Bis dahin zeigt der Leerzustand nur das PDF-Icon.

| Datei | Aussehen |
| --- | --- |
| Bereit | Format und Umfang in `ink-muted` |
| Offen | Rahmen in `accent`, `aria-current` |
| Lädt hoch oder wird verarbeitet | Icon atmet (`animate-busy`), Status als Text |
| Fehlgeschlagen | Grund in `danger`. Geöffnet erklärt der Bereich, was los ist und was hilft |

## Chat

- **Frage** rechts in einer Sprechblase (`accent-soft`), **Antwort** links ohne Kasten. So bleibt lange Schrift ruhig.
- **Belege** unter der Antwort, einer pro Zitat: Ziffer, Auszug in einer Zeile, darunter Datei und Seite. Eine Seite gibt es nur beim PDF.
- **Eingabefeld:** Wächst mit dem Text. Enter sendet, Umschalt und Enter macht eine neue Zeile. Rechts steht, wie viele Dateien bereit sind.

## Zitate

| | Marke | Beleg | Auf Papier |
| --- | --- | --- | --- |
| Nicht offen | `citation` auf `citation-soft` | Rahmen `line` | Stelle auf `citation-paper` |
| Offen | `on-fill` auf `citation` | Rahmen `citation` | Stelle auf `citation`, am Seitenrand ihre Ziffer |

- **Marke:** Hängt mit `whitespace-nowrap` am Wort davor und rutscht nie allein in die nächste Zeile. Ihre Klickfläche wächst über `::after` auf 44 × 44 px. Stehen zwei Marken direkt nebeneinander, überlappen sich die Flächen am Rand.
- **Sprung:** Ist die Stelle nicht zu sehen, scrollt das Dokument sie ins obere Drittel. Dann zieht sich das Grün mit `animate-mark` einmal darüber.
- **Blättern:** Die Kopfzeile des Dokuments zählt die Stellen („Stelle 1 von 3“) und führt zur vorigen und nächsten.
- **Datei entfernt:** Marke und Beleg bleiben lesbar, lassen sich aber nicht mehr öffnen. Der Beleg sagt, warum.
- Über einem echten PDF liegt die Farbe mit `mix-blend-multiply`, damit die Schrift darunter schwarz bleibt.

## Typografie

Eine Schrift: **Hanken Grotesk**. Sie ist ruhig, gut lesbar und wirkt auch in kleinen Größen nicht technisch. Sie steht unter der Open Font License und liegt unter `src/app/fonts/`. Enthalten ist der Zeichensatz Latin mit Umlauten, andere Zeichen zeigt die Systemschrift.

| Rolle | Klasse |
| --- | --- |
| Login, Liste der Notebooks | `text-display`, einmal pro Seite |
| Titel des Notebooks, eines Dialogs, einer Meldung | `text-title` |
| Frage, Antwort, Text im Feld | `text-body`, ist Standard |
| Dateiname, Button, Tab, Menü | `text-label font-medium` |
| Beleg, Erklärung | `text-label` |
| Format, Seite, Status, Ziffer der Marke | `text-caption` |

## Text

- **Weglassen, was man sieht.** Kein „Dateien“ über den Kacheln, kein „.pdf“ am Namen, kein „Bereit“ an einer bereiten Datei.
- **Nennen, was man nicht sieht:** Fehler mit Grund und nächstem Schritt, und was beim Löschen verloren geht.
- Buttons nennen die Handlung. Symbole ohne Text haben immer ein `aria-label`. Texte duzen.

## Zustände

| Zustand | Aussehen |
| --- | --- |
| Leer | Datei-Icons, ein Satz, die Hauptaktion „Hinzufügen“ in `accent`. Die ganze Seite nimmt Dateien an |
| Lädt | Drei Punkte in `busy` und „Sucht in 3 Dateien“, an der Stelle der Antwort. `role="status"` |
| Fehler | Text in `danger`: was los ist und was hilft. Bei Vorübergehendem darunter „Erneut versuchen“. Steht dort, wo er auftrat. `role="alert"` |
| Keine Treffer | „Dazu steht nichts in deinen Dateien.“ und was man tun kann, in `ink-muted`. Es ist kein Fehler und deshalb nicht rot |

Ein gesperrtes Element sagt, warum. Beispiel: Ohne bereite Datei steht im Eingabefeld „Füge zuerst eine Datei hinzu“.

## Barrierefreiheit

- **Kontrast:** Es gelten nur die Paare aus der [Kontrasttabelle](design-tokens.md#kontraste). Schrift erreicht mindestens 4,5 : 1, Rahmen und Fokus mindestens 3 : 1, ein Test rechnet nach. Schrift wird nie über `opacity` abgeschwächt.
- **Farbe nie allein:** Zitat mit Ziffer, Format und Fehler mit Text, offene Stelle mit Ziffer am Rand.
- **Fokus:** `globals.css` setzt für alles einen Rahmen von 2 px. Wo ein scrollender Bereich ihn abschneiden würde, liegt er mit `-outline-offset-2` innen. Nur das Eingabefeld im Chat zeigt den Fokus am Rahmen: Er wechselt von `line-strong` zu `accent`.
- **Größe:** Jedes Bedienelement hat eine Klickfläche von mindestens 44 × 44 px (`min-h-target`, `size-target`).
- **Tastatur:** Verhalten kommt von Base UI. Was die Maus beim Überfahren zeigt, zeigt auch der Fokus. Scrollende Bereiche sind mit Tab erreichbar.
- **Erzwungene Farben** (Windows-Kontrastdesigns): Flächenfarben fallen weg. Kacheln, gefüllte Buttons, Sprechblasen und Marken haben deshalb einen durchsichtigen Rahmen (`border border-transparent`), der dann sichtbar wird. Die offene Datei wird unterstrichen.
- **Bewegung:** `prefers-reduced-motion` wirkt über die Tokens und braucht in Komponenten keinen eigenen Code.

## Nur dunkel

Die App ist nur dunkel, einen Umschalter gibt es nicht.

- Auf dunklem Grund ist das Papier das Hellste im Bild. Der Blick geht von selbst zur Quelle, und genau darum geht es.
- Jede Komponente und jedes Kontrastpaar wird nur einmal geprüft. Das passt zum Umfang des Projekts.

Die Farben heißen nach Aufgabe. Ein helles Schema ließe sich über die Variablen nachrüsten.

## Basis-Komponenten

Umfang für [#16](https://github.com/mkj777/everlast-notebook/issues/16), in `src/components`. Base UI liefert Verhalten und ARIA, wir die Gestaltung.

| Komponente | Grundlage in Base UI | Varianten und Zustände |
| --- | --- | --- |
| Button | `Button` | Hauptaktion (`accent`), Standard (`surface-raised`), auf Flächen ohne Kontrast mit Rahmen (`line-strong`), Löschen (`danger`), nur Symbol. Lädt: Breite und Name bleiben, davor die drei Punkte |
| Textfeld, Textarea | `Field`, `Input` | `surface-raised rounded-control` mit Rahmen `line-strong`, mit Fokus `accent`, bei Fehler `danger` mit Text darunter. Label darüber. Nur das Eingabefeld im Chat hat stattdessen ein `aria-label` |
| Dialog | `Dialog` | `max-w-dialog bg-surface p-8 rounded-panel shadow-popup z-dialog`, Hintergrund `overlay` |
| Bestätigungsdialog | `AlertDialog` | Nennt, was verloren geht. Fokus zuerst auf „Abbrechen“ |
| Menü | `Menu` | `bg-surface-raised rounded-control shadow-popup z-popup`, Einträge 44 px hoch, Löschen in `danger` und zuletzt |
| Tabs | `Tabs` | In einer Leiste auf `surface`, gewählt: `ink` auf `surface-raised`, sonst `ink-muted` |
| Popover, Tooltip | `Popover`, `Tooltip` | `bg-surface-raised rounded-control shadow-popup z-popup`. Tooltip nur für Symbole ohne Text. Der Auszug zu einem Zitat steht im Beleg und braucht kein Popover |
| Toast | `Toast` | Bestätigung nach einer Aktion, `z-toast`. Steht unten über dem Eingabefeld. Fehler stehen am Ort des Geschehens, nicht im Toast |
| Leerzustand | eigenes Markup | Icon, ein Satz, eine Hauptaktion |
| Dateikachel mit Status | eigenes Markup | siehe [Dateien](#dateien) |

Zitatmarke, Beleg und Hervorhebung im Dokument gehören zu den Feature-Issues und bauen auf diesen Komponenten auf.
