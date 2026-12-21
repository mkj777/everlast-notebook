# Design-System

Regeln für jede Oberfläche der App. Die Werte stehen in den [Design-Tokens](design-tokens.md). Wie alles zusammen aussieht, zeigt die Musterseite: `pnpm dev` starten, `/dev/tokens` öffnen.

## Idee

Die App ist ein ruhiger, schwarzer Arbeitsplatz. Links stecken die Dateien als Blätter in einer Ablage. Wer eine öffnet, legt sie auf einen Tisch aus Nussbaum. Papier ist immer Quelle, alles andere ist die App. **Blattgrün führt zur Quelle.** Die Ziffer im Chat, der Reiter am Blatt in der Ablage und der Reiter an der Seite sind dasselbe Zeichen.

## Drei Ebenen

Auf jedem Bildschirm gibt es genau drei Ebenen. Wer etwas Neues einbaut, ordnet es zuerst einer davon zu.

| Ebene | Was | Wie |
| --- | --- | --- |
| Zuerst | Frage und Antwort, offene Stelle im Dokument | `ink` auf `surface`, `text-title` und `text-body`, Papier |
| Danach | Eingabefeld, offene Datei in der Ablage | `ink`, helles Blatt (`paper`) |
| Am Rand | Andere Dateien, Tabs, Seitenzahl, Plus | `ink-muted`, Blätter in `paper-shade` |

Das Papier auf dem Holz ist der eine Bruch im Bild. Einen zweiten gibt es nicht.

## Regeln

Sie stammen aus einem Vergleich von elf Seiten am 21.12.2026 (Henge, Vipp, Buster + Punch, Poliform, Vitsœ, Teenage Engineering, McIntosh, Bang & Olufsen, Leica, Ableton, Linear), gemessen bei 1440 px Breite. Dazu kommen Linears Bericht [A calmer interface](https://linear.app/now/behind-the-latest-design-refresh), Vercels [Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines) und die Design-Skills [Hallmark](https://github.com/Nutlope/hallmark), [interface-design](https://github.com/Dammyjay93/interface-design) und [nothing-design](https://github.com/dominikmartn/nothing-design-skill).

| Beobachtung | Regel hier |
| --- | --- |
| Ein Objekt trägt den Bildschirm, die Bedienung tritt an den Rand | Pro Bereich zieht genau eine Sache den Blick an: die Antwort, das Papier |
| Große Schrift ist dünn und rund dreimal so groß wie Text (Henge 50 zu 16 px, Vipp 42 zu 14 px) | `display` zu `body` ist 52 zu 17 px. Große Schrift hat Schnitt 300, nie fett |
| Vier bis 63 Wörter pro Bildschirmhöhe bei Teenage Engineering, Vipp, Henge und Linear | Jedes Wort braucht einen Grund, siehe [Text](#text) |
| Sechs Seiten haben überwiegend Kanten ohne Radius | Bereiche und Papier sind eckig. Was man drückt, hat 2 px |
| Farbe sitzt auf kleinen Flächen: roter Punkt bei Leica, rote Knöpfe bei Teenage Engineering | Grün gibt es nur an Zitaten und an der Hauptaktion, wenn sie gerade möglich ist. Der Knopf zum Fragen wird erst grün, wenn etwas im Feld steht |
| Material ist echt und wird nicht durch Effekte ersetzt | Papier gibt es nur für Dateien, Holz nur unter der geöffneten. Keine Verläufe, kein Leuchten, kein Glas |
| Linear dimmt die Navigation, damit der Inhalt vorgeht | Ablage und Tabs liegen auf dem dunkleren `canvas`, geschlossene Dateien sind abgedunkelt |
| Linear: Struktur spürt man, man sieht sie nicht | Bereiche trennt eine Stufe Helligkeit, keine Linie |
| Linear richtet Beschriftungen, Symbole und Buttons streng aneinander aus | Was nebeneinander steht, beginnt auf derselben Höhe, siehe [Layout](#layout) |

Daran erkennt man einen Verstoß:

- Holz irgendwo außer unter einem geöffneten Dokument
- Papier für etwas, das nicht aus einer Datei stammt
- mehr als eine grüne Fläche pro Bereich, die kein Zitat ist
- eine Fläche in einer Fläche in einer Fläche
- ein Rahmen, der nur gruppiert. Das macht Abstand
- Versalien, eine kleine Zeile über einer Überschrift, ein farbiger Strich am linken Rand
- ein Symbol, das ein Wort daneben nur wiederholt. Nur im Leerzustand steht das Plus neben Text

## Material

| Material | Tokens | Wo |
| --- | --- | --- |
| Schwarz | `canvas` | Ablage, Tabs. Alles, was der Orientierung dient |
| Schwarz, eine Stufe heller | `surface` | Chat, Dialoge, Login. Alles, worum es geht |
| Papier | `paper`, `paper-shade`, `paper-ink` | Seiten, wörtliche Auszüge und Blätter in der Ablage. Was auf Papier steht, steht so in der Quelle |
| Holz | `bg-wood bg-grain bg-cover` | Nur unter dem geöffneten Dokument |

**Weiße PDF-Seiten** wirken in einer dunklen App grell. Der Viewer legt sie deshalb mit `mix-blend-multiply` auf `bg-paper`. Weiß wird dadurch zu Papier, Schrift bleibt schwarz, Bilder werden minimal wärmer. Der Schatten `shadow-page` legt die Seite auf das Holz.

## Ablage

Die linke Spalte ist kein Menü. Dort liegen die Dateien, aus denen die Antworten kommen.

- **Fach:** Jede Datei steckt als Blatt hinter einer Vorderkante in `surface-raised`. Auf der Kante steht der Name. Zwei Fächer liegen nebeneinander, mit 12 px Abstand: Jede Datei hat ihre eigene Kante, nie teilen sich zwei eine.
- **Format:** Oben auf dem Blatt steht `PDF`, `DOCX`, `MD` oder `TXT`, darunter das Schriftbild des Formats. Eigene Farben je Format gibt es nicht. Screenreader lesen das Format mit.
- **Lage:** Ein Blatt ragt umso weiter heraus, je näher es dem Gespräch ist. Es schiebt sich hinein, solange die Datei verarbeitet wird, hebt sich unter der Maus und steht offen ganz oben und hell.
- **Zitiert:** Stammt ein Zitat im Chat aus der Datei, hängt am Blatt ein grüner Reiter.
- **Hinzufügen:** Das Plus steht neben dem Titel des Notebooks und bleibt auch bei vielen Dateien sichtbar. Dateien lassen sich auf die ganze Ablage ziehen.
- **Kontext im Chat:** Das Eingabefeld nennt, wie viele Dateien bereit sind: „Frage an 3 Dateien“.

Geöffnet liegt jede Datei als Papier auf dem Holz. PDF und Word behalten ihre eigene Schrift, Markdown und Text nehmen die der App. Eine Seitenzahl gibt es nur beim PDF, sonst führt allein die markierte Stelle.

## Layout

**Drei gemeinsame Linien** halten die Bereiche zusammen:

1. Kopfzeile: Titel des Notebooks mit Plus, Name des Dokuments mit Seitenzahl und Kreuz, 16 px vom oberen Rand, 44 px hoch.
2. Inhalt: Offenes Blatt, erste Frage und Papierkante beginnen 32 px darunter.
3. Fuß: Das Eingabefeld endet 32 px über dem unteren Rand.

| Breite | Aufteilung |
| --- | --- |
| ab 375 px | Ein Bereich zur Zeit, Tabs „Dateien“, „Chat“, „Dokument“ ganz oben. Die Linien darunter bleiben gleich, im Chat entfällt die leere Kopfzeile. Ein Zitat öffnet das Dokument, das Kreuz führt zurück zum Chat |
| `tablet`, ab 768 px | Zwei gleich breite Bereiche. Der Chat bleibt stehen, daneben liegen Ablage oder Dokument |
| `desktop`, ab 1200 px | Ablage (`rail`), Chat und Dokument. Ist keines offen, bekommt der Chat den Platz, sein Text bleibt in der Lesespalte (`reading`) |

```text
375 px              768 px, Dokument zu     1200 px, Dokument offen
┌─────────────────┐ ┌──────────┬──────────┐ ┌────────┬──────────┬──────────┐
│ Datei. Chat Dok.│ │ Titel  + │          │ │ Titel +│          │ Name 3 × │ 1
│         ────    │ │          │          │ │        │          │          │
│ Frage           │ │ ▪PDF  MD │ Frage    │ │▪PDF ▪MD│ Frage    │ ┌──────┐ │ 2
│ Antwort ▪       │ │ ─── ──── │ Antwort ▪│ │─── ────│ Antwort ▪│ ▪ Seite│ │
│                 │ │ DOCX TXT │          │ │DOCX TXT│          │ │      │ │
│ Frage         ↑ │ │ ──── ─── │ Frage  ↑ │ │──── ───│ Frage  ↑ │ │      │ │ 3
└─────────────────┘ └──────────┴──────────┘ └────────┴──────────┴─┴──────┴─┘
```

- Text steht linksbündig. Fragen und Antworten stehen untereinander, ohne Sprechblasen.
- Jeder Bereich scrollt für sich, das Eingabefeld bleibt unten. Höhen rechnen mit `dvh`, das gleicht die Leisten des Browsers aus. Die Bildschirmtastatur verkleinert `dvh` nicht, deshalb wird das Eingabefeld mit offener Tastatur eigens geprüft.
- Kein waagerechtes Scrollen. Rasterspalten sind `minmax(0, 1fr)` (`grid-cols-1`), lange Namen brechen mit `wrap-anywhere` um.

## Abstände

- Je weiter zwei Dinge auseinandergehören, desto größer der Sprung: 16 px zwischen Frage und Antwort, 64 px zur nächsten Frage, 96 px zwischen Abschnitten.
- Rand eines Bereichs: 24 px auf dem Handy, darüber 48 px für Chat und Dokument.
- Leere ist erlaubt. Ein kurzer Chat füllt den Bereich nicht auf.
- Abstände zwischen Geschwistern kommen aus `gap` am Elternelement, nicht aus `margin`.

## Typografie

Eine Schrift: **Archivo**, auf 108 % Breite gestellt. Das erinnert an die Beschriftung von Geräten und bleibt auch dünn gut lesbar. Sie steht unter der Open Font License und liegt unter `src/app/fonts/`. Enthalten ist der Zeichensatz Latin mit Umlauten, andere Zeichen zeigt die Systemschrift.

| Rolle | Klasse |
| --- | --- |
| Login, Liste der Notebooks, Leerzustand | `text-display`, einmal pro Seite |
| Frage im Chat, Titel eines Dialogs | `text-title` |
| Antwort, Text im Feld | `text-body`, ist Standard |
| Titel des Notebooks und des Dokuments, Button, Tab, Menü | `text-label` |
| Ziffer der Zitatmarke, Name und Format in der Ablage, Fehlergrund | `text-caption` |

Rang entsteht durch Größe und Abstand. `font-medium` gibt es nur auf grüner Fläche und für die Ziffer der Marke.

## Text

- **Weglassen, was man sieht.** Kein „Dateien“ über der Ablage, kein „.pdf“ am Namen, kein „Bereit“ an einer bereiten Datei.
- **Nennen, was man nicht sieht:** Fehler mit Grund und nächstem Schritt, und was beim Löschen verloren geht.
- Symbole ohne Text haben immer ein `aria-label`. Was nur gezeigt wird, etwa ein Ladebalken, steht zusätzlich als `sr-only` im Dokument.
- Buttons nennen die Handlung („Dateien hinzufügen“) und behalten den Namen bis zur Bestätigung („Dateien hinzugefügt“). Texte duzen.

## Zitate

| | Im Chat | Auf Papier |
| --- | --- | --- |
| Nicht offen | Ziffer in `citation` auf `citation-soft` | Stelle auf `citation-paper` |
| Offen | Ziffer in `on-fill` auf `citation`, `aria-current` | Stelle auf `citation`, dazu ein Reiter mit derselben Ziffer am linken Seitenrand |

- **Marke:** `inline`, damit sie nicht ohne das Wort davor in die nächste Zeile rutscht. Sichtbar ist sie etwa 26 × 28 px groß, ihre Klickfläche wächst über `::after` auf 44 × 44 px. Stehen zwei Marken direkt nebeneinander, überlappen sich die Flächen am Rand, jede behält mindestens 24 px für sich.
- **Sprung:** Ist die Stelle nicht zu sehen, scrollt das Dokument sie ins obere Drittel. Dann zieht sich das Grün mit `animate-mark` einmal darüber. Das ist die einzige Bewegung, die Aufmerksamkeit sucht.
- **Auszug im Popover:** ein Stück Papier, also `bg-paper text-paper-ink`, darunter Name und Seite.
- Über einem echten PDF liegt die Farbe mit `mix-blend-multiply`, damit die Schrift darunter schwarz bleibt.

## Zustände

| Zustand | Aussehen |
| --- | --- |
| Leer | Nur die Aktion „Dateien hinzufügen“ in `text-display`, mit grünem Plus und den erlaubten Formaten darunter. Der ganze Bereich nimmt Dateien an |
| Lädt | Balken in `busy`, der in seiner Spur läuft (`animate-busy`), an der Stelle des Ergebnisses. `role="status"` mit Text für Screenreader |
| Fehler | Text in `danger`, was los ist und was hilft. Bei Vorübergehendem darunter „Erneut versuchen“. Steht dort, wo er auftrat. `role="alert"` |
| Keine Treffer | „In deinen Quellen habe ich dazu nichts gefunden.“ in `no-match`, davor eine leere, gestrichelte Zitatmarke. Es ist kein Fehler und deshalb nicht rot |

| Datei in der Ablage | Aussehen |
| --- | --- |
| Bereit | Blatt in `paper-shade`, Name in `ink-muted` |
| Offen | Blatt in `paper`, ganz herausgezogen, Name in `ink`, `aria-current` |
| Lädt hoch oder wird verarbeitet | Blatt halb im Fach, Ladebalken auf der Kante |
| Fehlgeschlagen | Leeres Blatt mit Kreuz zum Entfernen, Grund in `danger` unter dem Namen. Was hilft, steht dabei, wenn es sich nicht aus dem Grund ergibt |

Ein gesperrtes Element sagt, warum. Beispiel: Ohne bereite Quelle steht im Eingabefeld „Füge zuerst eine Datei hinzu“.

## Barrierefreiheit

- **Kontrast:** Es gelten nur die Paare aus der [Kontrasttabelle](design-tokens.md#kontraste). Schrift erreicht mindestens 4,5 : 1, Rahmen und Fokus mindestens 3 : 1, ein Test rechnet nach. Auf Holz zählt der hellste Ton der Maserung. Schrift wird nie über `opacity` abgeschwächt.
- **Farbe nie allein:** Zitat mit Ziffer, Fehler mit Text, offene Datei mit herausgezogenem Blatt, gewählter Tab mit Linie.
- **Fokus:** `globals.css` setzt für alles einen Rahmen von 2 px mit 2 px Abstand. Auf Papier hat er die Farbe `paper-ink`. Nur im Eingabefeld übernimmt das die Linie darunter: Sie wechselt von `line-strong` zu `ink`.
- **Größe:** Jedes Bedienelement hat eine Klickfläche von mindestens 44 × 44 px (`min-h-target min-w-target`).
- **Tastatur:** Verhalten kommt von Base UI. Was die Maus beim Überfahren zeigt, zeigt auch der Fokus.
- **Erzwungene Farben** (Windows-Kontrastdesigns): Flächenfarben und Maserung fallen weg. Gefüllte Buttons und Zitatmarken haben deshalb einen durchsichtigen Rahmen (`border border-transparent`), der dann sichtbar wird. Der Name der offenen Datei wird unterstrichen.
- **Bewegung:** `prefers-reduced-motion` wirkt über die Tokens und braucht in Komponenten keinen eigenen Code.

## Nur dunkel

Die App ist nur dunkel, einen Umschalter gibt es nicht.

- Die Gestaltung lebt vom Schwarz. Hell wäre es eine andere App, kein anderes Farbschema.
- Auf dunklem Grund ist das Papier das Hellste im Bild. Der Blick geht von selbst zur Quelle, und genau darum geht es.
- Jede Komponente und jedes Kontrastpaar wird nur einmal geprüft.

Die Farben heißen nach Aufgabe oder Material. Ein helles Schema ließe sich über die Variablen nachrüsten, bräuchte aber eigene Schatten und eine helle Maserung.

## Basis-Komponenten

Umfang für [#16](https://github.com/mkj777/everlast-notebook/issues/16), in `src/components`. Base UI liefert Verhalten und ARIA, wir die Gestaltung.

| Komponente | Grundlage in Base UI | Varianten und Zustände |
| --- | --- | --- |
| Button | `Button` | Hauptaktion (`accent`), Standard (Rahmen `line-strong`), Löschen (`danger`), nur Text, nur Symbol. Lädt: Breite und Name bleiben, Ladebalken an der Unterkante |
| Textfeld, Textarea | `Field`, `Input` | Linie unten statt Kasten, 2 px in `line-strong`, mit Fokus `ink`, bei Fehler `danger` mit Text darunter. Label darüber. Nur das Eingabefeld im Chat hat stattdessen ein `aria-label` |
| Dialog | `Dialog` | `max-w-dialog bg-surface p-8 rounded-edge shadow-popup z-dialog`, Hintergrund `overlay` |
| Bestätigungsdialog | `AlertDialog` | Nennt, was verloren geht. Fokus zuerst auf „Abbrechen“ |
| Menü | `Menu` | `bg-surface-raised rounded-edge shadow-popup z-popup`, Einträge 44 px hoch, Löschen in `danger` und zuletzt |
| Tabs | `Tabs` | Auf `canvas`, gewählt: `ink` und eine Linie von 2 px darunter, sonst `ink-muted` |
| Popover, Tooltip | `Popover`, `Tooltip` | Popover für Zitatmarken als Stück Papier. Öffnet bei Maus, Fokus und Antippen. Tooltip nur für Symbole ohne Text |
| Toast | `Toast` | Bestätigung nach einer Aktion, `z-toast`. Fehler stehen am Ort des Geschehens, nicht im Toast |
| Leerzustand | eigenes Markup | Eine Aktion in `text-display`, sonst nichts |
| Datei in der Ablage | eigenes Markup | siehe [Ablage](#ablage) und [Zustände](#zustände) |

Zitatmarke, Reiter und Hervorhebung im Dokument gehören zu den Feature-Issues und bauen auf diesen Komponenten auf.
