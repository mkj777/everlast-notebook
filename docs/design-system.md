# Design-System

Regeln für jede Oberfläche der App. Die Werte stehen in den [Design-Tokens](design-tokens.md). Wie alles zusammen aussieht, zeigt die Musterseite: `pnpm dev` starten, `/dev/tokens` öffnen. Dort lässt sich die App-Ansicht ausprobieren, darunter stehen das Zeichen, jede Animation zum Abspielen, jedes Icon und jede Basis-Komponente in ihren Zuständen.

## Idee

Jede Ansicht hat denselben [Rahmen](#rahmen): oben links steht, wo man ist und wie man zurückkommt, oben rechts das Profil und, wo es sonst nirgends steht, was man hinzufügen kann. Darunter liegt nur die Arbeit. Im Notebook sind das Dateien, Chat und Dokument nebeneinander. Der Aufbau ist vertraut, damit niemand ihn lernen muss. Drei Dinge machen ihn aus:

- **Dateien liegen da wie Dateien.** Kacheln mit großem Icon direkt auf dem Grund, statt einer Liste in einem Kasten. Man sieht, was in die Antworten einfließt.
- **Belege stehen unter jeder Antwort.** Man prüft sie, ohne das Dokument zu öffnen.
- **Grün führt zur Quelle.** Marke, Beleg und markierte Stelle tragen dieselbe Farbe und dieselbe Ziffer.

Alles andere tritt zurück: warmes Schwarz, eine Schrift, keine Kulisse. Drei Fassungen sind verworfen: eine helle, weil die App dunkel und warm sein soll, eine mit Holz und Papierfächern, weil sie zu speziell und zu umständlich war, und braunere Flächen in der Farbe von dunklem Holz. Die gehörten zum Vorschlag für [#53](https://github.com/mkj777/everlast-notebook/issues/53), aber Max gefallen die ruhigeren Töne besser (22.12.2026).

## Regeln

Sie stammen aus einem Vergleich von elf Seiten am 21.12.2026 (Henge, Vipp, Buster + Punch, Poliform, Vitsœ, Teenage Engineering, McIntosh, Bang & Olufsen, Leica, Ableton, Linear). Dazu kommen Linears Bericht [A calmer interface](https://linear.app/now/behind-the-latest-design-refresh), Vercels [Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines) und die Design-Skills [Hallmark](https://github.com/Nutlope/hallmark), [interface-design](https://github.com/Dammyjay93/interface-design) und [nothing-design](https://github.com/dominikmartn/nothing-design-skill).

| Beobachtung | Regel hier |
| --- | --- |
| Farbe sitzt auf kleinen Flächen: roter Punkt bei Leica, rote Knöpfe bei Teenage Engineering | Kräftiges Grün gibt es nur an Zitaten, an der Hauptaktion, im Zeichen und als Rahmen um das, was offen ist oder den Fokus hat. Der Knopf zum Senden wird erst grün, wenn etwas im Feld steht |
| Vier bis 63 Wörter pro Bildschirmhöhe bei Teenage Engineering, Vipp, Henge und Linear | Jedes Wort braucht einen Grund, siehe [Text](#text) |
| Linear: Struktur spürt man, man sieht sie nicht | Bereiche trennen sich durch Helligkeit und 8 px Abstand, nicht durch Linien |
| Linear richtet Beschriftungen, Symbole und Buttons streng aneinander aus | Kopfzeilen sind 60 px hoch, Kacheln und Bereiche beginnen auf derselben Höhe. Der Pfeil zurück sitzt in jeder Ansicht am selben Fleck |
| Höhe heißt im Dunklen heller, nicht mehr Schatten (Hallmark, interface-design) | `canvas`, `surface`, `surface-raised`, `surface-hover`. Schatten hat nur, was über der Seite schwebt |
| Was man bedienen kann, muss so aussehen (Web Interface Guidelines) | Bedienbares liegt auf `surface-raised` oder hat einen Rahmen. Wann ein Symbol ohne Text auskommt, regeln die [Icons](#icons) |

Daran erkennt man einen Verstoß:

- mehr als ein gefüllter grüner Button pro Bereich
- Farbe, die nichts bedeutet, dazu Verläufe, Leuchten, Glas
- eine dritte Fläche in einer Kachel
- Versalien, eine kleine Zeile über einer Überschrift, ein farbiger Strich am linken Rand
- ein Bedienelement, das man erst durch Ausprobieren findet
- eine Ansicht ohne den gemeinsamen Rahmen, oder ein Kasten um etwas, das selbst schon eine Kachel ist
- ein Icon mit zwei Bedeutungen, oder zwei Icons für dieselbe
- ein drehender Kreis, Punkte oder ein Lichtstreifen als Ladeanzeige

## Rahmen

`AppHeader` aus `src/components/app-header.tsx` steht über jeder Ansicht, auch wenn sie lädt, leer ist, nicht gefunden wird oder scheitert. Er liegt direkt auf dem Grund.

| Platz | Was dort steht |
| --- | --- |
| Links außen | Der Weg zurück: Zeichen und „Notebooks“, auf dem Handy ein Pfeil. In der Übersicht und auf der Landingpage nur das Zeichen, dort geht es nicht weiter hoch. Beim Login ein Pfeil zur Landingpage |
| Daneben | Wo man ist: die Überschrift der Seite. Im Notebook sein Titel, dahinter das Menü mit allem, was das ganze Notebook betrifft: „Umbenennen“, „Verlauf leeren“, „Löschen“ |
| Rechts | Hinzufügen: „Notebook“ oder „Datei“. Gibt es noch nichts, steht der Button groß in der Mitte und hier nicht. „Datei“ steht nur hier, wenn die Dateien gerade nicht zu sehen sind: auf dem Handy im Chat, auf dem Tablet neben einem offenen Dokument. Sonst steht es [bei den Dateien](#dateien) |
| Rechts außen | Das [Profil](#profil). Ohne Anmeldung stattdessen „Anmelden“ |

- **Ein Titel, eine Zeile:** Lange Titel werden gekürzt. Ganz steht er im Feld zum Umbenennen und in der Übersicht.
- **Dokument:** Es hat einen eigenen Kopf mit Name, Seite und Blättern. Auf dem Handy füllt es den Bildschirm. Dort ersetzt dieser Kopf den Rahmen, und der Pfeil links führt zurück. Hinzufügen und Profil fehlen so lange. Ab `tablet` bleibt der Rahmen stehen, und ein Kreuz rechts schließt den Bereich.
- **Login:** Hatte früher keinen Rahmen und wirkte deshalb zwischen Landingpage und Übersicht wie eine fremde Seite. Jetzt bleibt die Kopfzeile auf dem ganzen Weg stehen. Statt des Zeichens steht dort der Pfeil, denn das Zeichen ist gerade groß auf der Seite.
- **Status und Fehler** stehen dort, wo sie entstehen, nie im Rahmen. Nur eine ungültige Eingabe beim Umbenennen steht unter ihrem Feld.
- **Eine neue Ansicht** setzt `AppHeader` ein, gibt ihm ihre Überschrift und höchstens eine Aktion.

## Icons

Alle Icons kommen aus [Lucide](https://lucide.dev/icons/) und stehen in `src/components/icons.tsx`. Selbst gezeichnet sind nur das [Zeichen](#zeichen) und das Blatt mit farbigem Band auf den [Dateikacheln](#dateien). Ein Icon steht immer für dieselbe Handlung. Ein Test gleicht diese Tabelle mit dem Code ab.

| Icon | Handlung oder Zustand | Allein oder mit Text |
| --- | --- | --- |
| `Plus` | Hinzufügen | Mit einem Wort: „Notebook“, „Datei“. Unter den Dateien „Datei hinzufügen“. Im Chat auf dem Handy allein |
| `ArrowLeft` | Zurück | Allein |
| `X` | Schließen | Allein |
| `ArrowUp` | Frage senden | Allein |
| `ChevronUp` | Vorige Stelle | Allein, daneben „Stelle 1 von 3“ |
| `ChevronDown` | Nächste Stelle | Allein, daneben „Stelle 1 von 3“ |
| `Ellipsis` | Menü „Optionen“ | Allein |
| `UserRound` | Profil | Allein |
| `Pencil` | Umbenennen | Mit Text |
| `Eraser` | Verlauf leeren | Mit Text |
| `LogOut` | Abmelden | Mit Text |
| `Trash2` | Löschen, Entfernen | Auf der Dateikachel allein, sonst mit Text |
| `RotateCw` | Erneut versuchen | Mit Text |
| `Files` | Tab „Dateien“ auf dem Handy | Mit Text |
| `MessageCircle` | Chat: Tab auf dem Handy, letzte Frage | Mit Text |
| `FileText` | Zahl der Dateien | Mit Zahl |
| `TextQuote` | Vom Zitat zur Stelle, auf der Landingpage | Mit Text |
| `TriangleAlert` | Fehler | Mit Text |
| `SearchX` | Keine Treffer | Mit Text |

- **Allein** steht ein Icon, wenn es jeder kennt und ein Fehlklick nichts kostet, weil er sich zurücknehmen lässt oder die App nachfragt. Es hat immer einen Namen (`aria-label`) und einen Tooltip. Beides liefern `IconButton` und `IconLink`.
- **Mit Text** steht es in Menüs, bei Fehlern und bei der Hauptaktion einer leeren Ansicht.
- **Nur Text** haben Buttons in Dialogen, „Anmelden“ und Links zu einer anderen Seite, zum Beispiel „Alle Notebooks“.
- **Kurze Wörter:** Zeigt der Button nur „Datei“, nennt sein `aria-label` die ganze Handlung: „Datei hinzufügen“.
- **Größe:** 20 px (`size-icon`), neben `text-caption` 16 px. Die Strichstärke bleibt die von Lucide.
- **Farbe:** wie die Schrift daneben. Allein in `ink-muted`, auf einer eigenen Fläche in `ink`.
- **Neben umbrechendem Text** hält `IconText` das Icon an der ersten Zeile.

## Zeichen

Zwei Linien, Frage und Quelle, schwingen von außen ein und treffen sich an der belegten Stelle. Zusammen ergeben sie ein N wie Notebook. Die Frage ist hell, die Quelle grün, wie im Rest der App.

- **Bau:** Beide Linien sind dieselbe Kurve, um 180° gedreht. In der Mitte gehen sie ohne Knick ineinander über. Davon leben die Animationen: Eine Linie kann auf der Bahn der anderen weiterlaufen.
- **Dateien:** `src/components/mark-path.ts` enthält die Kurven, `mark.tsx` das Zeichen in der App, `mark.svg` das Icon im Browser-Tab. Es hat einen dunklen Grund, damit die helle Linie auch in einem hellen Tab zu sehen ist.
- **Größe:** ab 16 px. Freiraum ringsum mindestens eine Strichstärke.

| Ton | Farben | Wo |
| --- | --- | --- |
| `duo` | `ink` und `accent` | Kopfzeile, Warten, Auftakt, groß beim Login |
| `mono` | Schriftfarbe, die Quelle schwächer | Im Button |
| `quiet` | `surface-hover` und `accent-soft` | Leerer Chat, Seite nicht gefunden |

| Zustand | Bedeutung |
| --- | --- |
| `still` | Die Linien treffen sich |
| `busy` | Sie suchen: laufen auf die andere Seite und zurück |
| `apart` | Sie finden nicht zusammen, zum Beispiel bei falschem Passwort |
| `gone` | Fertig: Sie ziehen sich in die Mitte zurück und machen Platz |

## Bewegung

Bewegung zeigt, was die App gerade tut. Ohne Anlass bewegt sich nichts, und niemand wartet auf eine Animation: Auch wenn sie noch läuft, ist die Seite schon bedienbar.

| Anlass | Was sich bewegt | Dauer | Verlauf |
| --- | --- | --- | --- |
| Maus, Fokus | Farbe | `quick` | `enter` |
| Klick auf einen Button | Er gibt 2 % nach | `quick` | `enter` |
| Dialog, Menü | Öffnen und Schließen | `move` | `enter`, `exit` |
| Erstes Öffnen der App | Auftakt: Linien laufen von den Rändern herein, 100 ms versetzt, dann fliegt das Zeichen an seinen Platz | 1,3 s und 560 ms | eigener, dann `flow` |
| Warten | Linien laufen in einer Schleife hin und zurück, die zweite 320 ms später | 3,6 s je Runde | `flow` |
| Antwort ist da | Linien ziehen sich in die Mitte zurück, die Antwort blendet ein | `move`, dann 480 ms | `flow`, `enter` |
| Zitat geöffnet | Grün zieht sich über die Stelle | 480 ms | `enter` |
| Von der Landingpage zum Login und nach dem Anmelden | Das Zeichen wächst aus der Kopfzeile und wandert dorthin zurück, siehe [Login und Logout](#login-und-logout) | `flow` | `flow` |

- **Auftakt:** Einmal pro Sitzung eines Tabs, auf der ersten Seite. Klick, Taste oder Eingabe überspringen ihn. Er landet auf dem Zeichen mit `landing`. Ist keins zu sehen, blendet er aus.
- **Aus der Schleife heraus:** Endet das Warten, laufen die Linien von dort weiter, wo sie gerade sind. Es gibt keinen Sprung zurück an den Anfang.
- **Überlappen:** Zwei Dinge starten nie gleichzeitig und warten nie ganz aufeinander.
- **Womit:** Reines CSS und SVG. Bewegt werden `transform`, `opacity` und der Versatz der gestrichelten Linie. Nur das Ende der Schleife braucht die Web Animations API.
- **Seitenwechsel:** `<ViewTransition>` von React, wenn ein Element auf beiden Seiten vorkommt.

## Laden

| Was lädt | Anzeige |
| --- | --- |
| Ein Bereich, dessen Aufbau feststeht | Skeleton aus `skeleton.tsx`: Notebooks, Titel, Dateien, Chatverlauf, Überblick, Dokument |
| Die Antwort auf eine Frage | `Waiting` mit Zeichen und Text |
| Eine Aktion | Zeichen im Button, der Name bleibt stehen |
| Eine Datei wird verarbeitet | Ihr Icon atmet, der Status steht darunter |

- **Maße:** Ein Skeleton hat die Abstände, Zeilenhöhen und Radien des echten Inhalts. Der Balken ist so hoch wie die Buchstaben, die Zeile so hoch wie die Zeile. Ändert sich eine Komponente, ändert sich ihr Skeleton mit.
- **Kurz laden zeigt nichts:** Die Umrisse blenden erst nach 120 ms ein.
- **Umrisse** sind `surface-hover` und atmen versetzt, so läuft die Bewegung durch den Bereich. Das Dokument bleibt beim Laden dunkel. Eine leere helle Seite wäre das Auffälligste im Bild. Das gilt auch beim Scrollen: Eine Seite wird erst hell, wenn sie gezeichnet ist.
- **Der Rahmen steht sofort.** Was man schon weiß oder schon bedienen kann, wird nicht durch Umrisse ersetzt. Öffnet man ein Notebook, ist der Weg zurück gleich da, Titel und Profil kommen als Umriss an ihrem Platz. Einen Button, der beim Nachladen ersetzt wird, zeigt die App nicht: Was man in ihm geöffnet hat, ginge wieder zu.

## Landingpage

Zeigt `/` ohne Anmeldung. Mit Anmeldung stehen dort die Notebooks. Sie erklärt in einem Blick, was die App kann, und bleibt klein.

- **Inhalt:** Kopfzeile mit „Anmelden“, ein Satz, drei Schritte, ein Bild der App. Mehr kommt nicht dazu.
- **„Anmelden“ statt „Testen“:** Eine Registrierung gibt es nicht. Der Hinweis „Zugänge legt der Betreiber an.“ steht deshalb gleich unter dem Satz.
- **Überschrift:** auf dem Handy `text-display`, ab `tablet` 64 px. So groß ist Schrift nur hier und beim Login.
- **Schritte:** je ein Icon in `accent` und wenige Worte, ohne Kachel, denn man kann sie nicht anklicken.
- **Bild:** Füllt den Rest des Fensters und wird unten abgeschnitten. Am Handy zeigt der Ausschnitt die markierte Stelle statt der ganzen, dann unlesbaren App.
- **Bild erneuern,** wenn sich das Notebook sichtbar ändert: lokale Supabase starten, die Umgebungsvariablen wie für die Browsertests setzen, `pnpm build`, dann `pnpm landing:image`. Zu sehen sind nur die Beispieldateien aus dem Repo. Gemini ist nicht nötig.

## Login und Logout

Liegt offen auf dem Grund wie die Landingpage. Kopfzeile, Ränder und Überschrift sitzen genau wie dort, und an der Stelle ihres Bildes steht das Zeichen, groß und in `duo`. Der Rand des Fensters schneidet es unten an, wie das Bild. Kästen und erklärender Text fehlen.

- **Aufteilung:** Im Querformat ab `tablet` steht das Formular links und das Zeichen daneben. Sonst steht das Zeichen darunter und füllt den Rest. So bleibt das Formular mit offener Tastatur oben im Bild.
- **Ausrichtung:** Nebeneinander beginnt das Zeichen auf der Höhe der Überschrift, darunter ist es so breit wie der Inhalt. Es ragt nie ins Formular.
- **Zurück:** Der Pfeil in der Kopfzeile führt zur Landingpage.

| Zustand | Formular | Zeichen |
| --- | --- | --- |
| Von der Landingpage | | wächst aus ihrer Kopfzeile heraus |
| Ruhe | | ruht |
| Klick, lädt | Button zeigt das Zeichen, der Name bleibt | sucht |
| Falsches Passwort | Beide Felder mit Rahmen in `danger`, die Meldung unter dem Button. Ihr Platz ist immer frei, nichts rutscht | Die Linien finden nicht zusammen |
| Erfolg | Die Startseite ist sofort da | wandert in ihre Kopfzeile |

Abmelden kann man sich im [Profil](#profil). Dabei geht das Formular sofort an den Server. Ein Vorhang nimmt die Inhalte aus dem Bild, die Linien laufen auseinander. Antwortet der Server vorher, spielt die Login-Seite den Rest ihres Weges. Erst danach zeichnet sich dort das große Zeichen. Holt der Browser die alte Seite über „Zurück“ aus dem Speicher, lädt sie neu und zeigt die Landingpage, aus einem Notebook heraus den Login.

## Profil

Ein Button mit dem Icon `UserRound`, 44 × 44 px groß. Er öffnet ein Popover mit der E-Mail-Adresse und „Abmelden“, mehr steht dort nicht.

- **Platz:** in jeder Ansicht oben rechts im [Rahmen](#rahmen). Das ersetzt die Entscheidung aus [#42](https://github.com/mkj777/everlast-notebook/issues/42): Im Notebook saß er unten links in der Seitenleiste und fehlte damit auf dem Handy im Chat. Eine Ausnahme bleibt: das offene Dokument auf dem Handy.
- **Fokus:** Beim Öffnen geht er auf das Popover, damit ein Screenreader zuerst die Adresse nennt und ein zweites Enter niemanden abmeldet. Tab führt zu „Abmelden“, Escape zurück zum Button.
- **Lange Adressen** brechen um.
- **Nach einem Serverfehler** steht statt der Adresse „Angemeldet“. Abmelden geht trotzdem.

## Flächen

| Fläche | Token | Wo |
| --- | --- | --- |
| Grund | `canvas` | Hinter allem. Kopfzeile, Dateien und die Kacheln der Übersicht liegen direkt darauf |
| Bereich | `surface rounded-panel` | Chat, Dokument, Dialog, Notebook ohne Dateien, Notebook in der Übersicht. Dort unter der Maus `surface-raised` |
| Element | `surface-raised rounded-control` | Kachel, Feld, Standardbutton. Unter der Maus `surface-hover` |
| Papier | `paper rounded-paper` | Seite des geöffneten Dokuments, Deckblatt in der Übersicht. Was darauf steht, steht so in der Datei |

**Kacheln auf dem Grund** heben sich deutlicher ab als früher im Bereich: `surface-raised` hat zu `canvas` einen Kontrast von 1,19, zu `surface` waren es 1,11. Schrift und Symbole darin behalten ihre geprüften Paare.

**Weiße PDF-Seiten** wirken in einer dunklen App grell. Der Viewer legt sie deshalb mit `mix-blend-multiply` auf `bg-paper`. Weiß wird dadurch wärmer und etwas dunkler, Schrift bleibt schwarz.

## Layout

| Breite | Aufteilung |
| --- | --- |
| ab 375 px | Ein Bereich zur Zeit, unter der Kopfzeile die Tabs „Dateien“ und „Chat“. Ein Dokument füllt den Bildschirm, der Pfeil führt dorthin zurück, wo man herkam: „Zurück zum Chat“ oder „Zurück zu den Dateien“. Die Zurück-Geste des Handys tut dasselbe |
| `tablet`, ab 768 px | Zwei gleich breite Bereiche. Der Chat bleibt stehen, daneben liegen Dateien oder Dokument |
| `desktop`, ab 1200 px | Dateien (`rail`), Chat und Dokument. Ist keines offen, bekommt der Chat den Platz, sein Text bleibt in der Lesespalte (`reading`) |

```text
375 px, Chat         768 px, Dokument zu          1200 px, Dokument offen
← Titel …      +  ○  N Notebooks/Titel…        ○  N Notebooks / Titel …                 ○
┌─────────────────┐  ┌────┐┌────┐ ┌────────────┐  ┌────┐┌────┐┌────────────┐┌───────────┐
│ Dateien │  Chat │  │    ││    │ │      Frage │  │    ││    ││      Frage ││ Name  ˄˅ ×│
└─────────────────┘  └────┘└────┘ │ Antwort 1  │  └────┘└────┘│ Antwort 1  ││ ┌───────┐ │
┌─────────────────┐  ┌────┐┌────┐ │ [1 Beleg ] │  ┌────┐┌────┐│ [1 Beleg ] ││ │       │ │
│           Frage │  │    ││    │ │            │  │    ││    ││            ││ │       │ │
│ Antwort 1       │  └────┘└────┘ │            │  └────┘└────┘│            ││1│ ▓▓▓▓  │ │
│ [1 Beleg      ] │  ┌╌╌╌╌╌╌╌╌╌╌┐ │            │  ┌╌╌╌╌╌╌╌╌╌╌┐│            ││ │       │ │
│                 │  │ +  Datei │ │            │  │ +  Datei ││            ││ │       │ │
│                 │  └╌╌╌╌╌╌╌╌╌╌┘ │            │  └╌╌╌╌╌╌╌╌╌╌┘│            ││ └───────┘ │
│ [Feld        ↑] │               │ [Feld   ↑] │              │ [Feld   ↑] ││           │
└─────────────────┘               └────────────┘              └────────────┘└───────────┘
```

- Jeder Bereich scrollt für sich, das Eingabefeld bleibt unten. Höhen rechnen mit `dvh`, das gleicht die Leisten des Browsers aus.
- **Tastatur:** Das Eingabefeld bleibt darüber. Auf Android verkleinert sie `dvh` (`interactiveWidget` in `layout.tsx`), auf iOS passt `use-above-keyboard.ts` die Höhe an. Nach dem Senden geht sie auf Touchgeräten zu, damit die Antwort Platz hat.
- **Wenig Höhe:** Im Notebook unter 480 px (`short:`) scrollen Chat und Dokument als Ganzes. Unter 240 px (`tiny:`) fallen Kopfzeile und Tabs weg, damit das Eingabefeld passt. Nur beim Umbenennen bleibt die Kopfzeile, denn dort steht dann das Feld.
- **Rand der Seite:** `p-safe`, also 8 px oder so viel, wie Kerbe und Home-Leiste brauchen.
- Kein waagerechtes Scrollen. Rasterspalten sind `minmax(0, 1fr)` (`grid-cols-1`), lange Dateinamen brechen in der Kachel um und werden in der Kopfzeile gekürzt.
- Abstände zwischen Geschwistern kommen aus `gap` am Elternelement. Je weiter zwei Dinge auseinandergehören, desto größer: 8 px zwischen Belegen, 16 px zwischen Frage und Antwort, 40 px zur nächsten Frage.

## Notebooks

- **Übersicht:** Eine Kachel pro Notebook, das zuletzt benutzte zuerst. Benutzt heißt: umbenannt, eine Datei hinzugefügt oder gefragt. Oben liegen die Deckblätter, darunter Titel, Zahl der Dateien und Tag („Heute“, „Gestern“, „19. Dez.“). Die ganze Kachel öffnet das Notebook.
- **Das zuletzt benutzte** ist doppelt so breit und zeigt die letzte Frage. Ist es das einzige, bekommt es die ganze Breite.
- **Raster:** Auf dem Handy zwei Spalten, darüber so viele, wie hineinpassen, mindestens 15 rem breit, ab 1200 px 18 rem. Alle Kacheln einer Zeile sind gleich hoch. Ein langer Titel wird gekürzt, die Kachel wächst nicht.
- **Deckblatt:** Das Bild der ersten Seite auf `paper`, oben abgerundet, unten angeschnitten. Höchstens zwei pro Notebook, zuerst die ältesten mit Bild. Das zweite schaut am Rand hervor und sagt: Hier ist mehr. Kein Stapel, kein Schatten.
- **Ohne Bild** liegt dort ein dunkles Blatt mit dem Datei-Icon: solange es entsteht, bei einer fehlgeschlagenen Datei und wenn sich die Seite nicht zeichnen lässt. Hell wird das Blatt erst mit dem Bild. Ein Notebook ohne Dateien zeigt das Zeichen in `quiet`.
- **Optionen:** Drei Punkte öffnen ein Menü mit „Umbenennen“ und „Löschen“, in der Übersicht und im Notebook. Dort steht dazwischen „Verlauf leeren“, sobald es etwas zu leeren gibt.
- **Umbenennen:** Das Feld ersetzt den Titel an seiner Stelle. Enter oder Verlassen speichert, Escape bricht ab. Im Notebook öffnet es auch ein Klick auf den Titel. Bei einem Fehler bleibt es offen, die Meldung steht darunter.
- **Name von selbst:** „Unbenanntes Notebook“ heißt nach der ersten Datei, sobald sie zusammengefasst ist. Der Titel wechselt ohne Hinweis. Ein selbst vergebener Name bleibt immer.
- **Löschen:** Der Dialog nennt Titel und Zahl der Dateien. Klappt es nicht, bleibt er offen und das Notebook erhalten.

## Dateien

- **Kachel:** Icon, Name, darunter der Umfang. Das Format steht schon auf dem Icon, ein Screenreader hört es trotzdem. Zwei nebeneinander, direkt auf dem Grund. Die ganze Kachel öffnet die Datei.
- **Icon:** Ein Blatt mit farbigem Band, darauf `PDF`, `DOCX`, `MD` oder `TXT`. Die Farben sind die gewohnten: PDF rot, Word blau, die anderen neutral.
- **Hinzufügen:** Direkt unter den Kacheln liegt ein Streifen mit gestricheltem Rahmen (`line-strong`): „Datei hinzufügen“, darunter „oder PDFs hierher ziehen“. Ohne Maus fehlt die zweite Zeile. Er scrollt nicht mit und bleibt so auch bei vielen Dateien sichtbar. Gestrichelt ist nur er, denn dort liegt noch nichts. Ablegen kann man auf der ganzen Seite, um die Dateien erscheint dabei ein Rahmen in `accent`.
- **Voll:** Bei 30 Dateien steht statt des Streifens, dass nichts mehr hineinpasst und was hilft. Der Button im Rahmen und der grüne Rahmen beim Ziehen fehlen dann auch.
- **Entfernen:** Papierkorb in der Ecke der Kachel, bei Maus und Fokus. Auf Touchgeräten und bei einer fehlgeschlagenen Datei ist er immer da. Vor dem Löschen fragt die App nach.
- **Formate:** Hochladen lassen sich nur PDFs, deshalb zeigt der Leerzustand nur das PDF-Icon. Die Icons für Word, Markdown und Text sind gestaltet, aber die Formate sind bewusst nicht gebaut. Sie sind ein möglicher nächster Schritt ([#32](https://github.com/mkj777/everlast-notebook/issues/32)).

| Datei | Aussehen |
| --- | --- |
| Bereit | Umfang in `ink-muted` |
| Offen | Rahmen in `accent`, `aria-current` |
| Lädt hoch oder wird verarbeitet | Icon atmet (`animate-busy`), Status als Text |
| Fehlgeschlagen | Warnzeichen und Grund in `danger`. Geöffnet erklärt der Bereich, was los ist und was hilft |

## Chat

- **Frage** rechts in einer Sprechblase (`accent-soft`), **Antwort** links ohne Kasten. So bleibt lange Schrift ruhig.
- **Antwort ist nur Text.** Absätze und Listen bleiben, Markdown, HTML, Links und Bilder gibt es nicht. Sie könnten aus einer fremden Datei stammen.
- **Belege** unter der Antwort, einer pro Stelle: Ziffer, Auszug in einer Zeile, darunter Datei und Seite. Der Auszug ist der Satz, der die Aussage stützt. Eine Seite gibt es nur beim PDF.
- **Eingabefeld:** Wächst mit dem Text. Enter sendet, Umschalt und Enter macht eine neue Zeile. Bei einer zu langen Frage steht rechts die Zahl der Zeichen. Solange eine Antwort läuft, kann man schreiben, aber nicht senden.
- **Überblick:** Steht über dem Verlauf in der Lesespalte, ohne Kasten, Überschrift oder Button. Eine Datei bekommt zwei bis drei Sätze. Ab zwei Dateien steht pro Datei der Name und darunter ihr Thema in `ink-muted`, nach fünf „und 3 weitere Dateien“. Er scrollt mit dem Verlauf weg.
- **Leer:** Das Zeichen in `quiet` und „Was möchtest du wissen?“. Nur ohne Überblick, also ohne Datei oder wenn die Zusammenfassung nicht geklappt hat. Einen Fehler zeigt die App dann nicht, denn fragen kann man trotzdem.
- **Verlauf leeren:** Steht im Menü neben dem Titel. Vorher fragt die App nach. Geht auch, während eine Antwort läuft: Sie verfällt, und man kann gleich neu fragen.
- **Scrollen:** Eine neue Frage und ihre Antwort rücken ins Bild. Ist die Antwort länger als der Bereich, beginnt er oben mit der Frage.

## Zitate

| | Marke | Beleg | Auf Papier |
| --- | --- | --- | --- |
| Nicht offen | `citation` auf `citation-soft` | Rahmen `line` | Stelle auf `citation-paper` |
| Offen | `on-fill` auf `citation` | Rahmen `citation` | Stelle auf `citation`, am Seitenrand ihre Ziffer |

- **Marke:** Hängt mit `whitespace-nowrap` am Wort davor und rutscht nie allein in die nächste Zeile. Ihre Klickfläche wächst über `::after` auf 44 × 44 px. Stehen zwei Marken direkt nebeneinander, überlappen sich die Flächen am Rand.
- **Sprung:** Ist die Stelle nicht zu sehen, scrollt das Dokument sie ins obere Drittel. Dann zieht sich das Grün mit `animate-mark` einmal darüber.
  Liegt sie weit weg, springt die Ansicht dorthin, statt an vielen Seiten vorbeizufahren.
- **Markiert ist der Satz, der die Aussage stützt**, nicht der ganze Abschnitt aus der Suche. Geht er auf der nächsten Seite weiter, bleiben Fuß- und Kopfzeile dazwischen frei.
- **Nicht zu finden:** Die Seite erscheint trotzdem. Darüber steht der Auszug mit seiner Ziffer und dem Hinweis, dass er sich nicht markieren ließ. Geraten wird nie.
- **Blättern:** Die Kopfzeile des Dokuments zählt die Stellen der Antwort in dieser Datei („Stelle 1 von 3“) und führt zur vorigen und nächsten. Bei einer einzigen steht dort nichts.
- **Ohne Zitat geöffnet** zeigt eine Datei ihren Anfang und keine Stellen. Ziffern gehören immer zu einer Antwort.
- **Fokus:** Öffnen setzt ihn ins Dokument, die Pfeiltasten scrollen sofort. Schließen, auch mit Escape, führt zurück zu Marke, Beleg oder Kachel.
- **Datei entfernt:** Marke und Beleg bleiben lesbar, lassen sich aber nicht mehr öffnen. Der Beleg sagt, warum.
- **Nicht zu öffnen** heißt: kein Button, keine Reaktion auf die Maus.
- Bei einem echten PDF liegt die Farbe unter dem Bild der Seite, und das Bild liegt mit `mix-blend-multiply` darüber. So bleibt die Schrift schwarz.

## Typografie

Eine Schrift: **Hanken Grotesk**. Sie ist ruhig, gut lesbar und wirkt auch in kleinen Größen nicht technisch. Sie steht unter der Open Font License und liegt unter `src/app/fonts/`. Enthalten ist der Zeichensatz Latin mit Umlauten, andere Zeichen zeigt die Systemschrift.

| Rolle | Klasse |
| --- | --- |
| Überschrift von Landingpage und Login | `text-display`, ab `tablet` 64 px. Einmal pro Seite |
| Zuletzt benutztes Notebook in der Übersicht | `text-display` ab `tablet`, einmal pro Seite |
| Überschrift in der Kopfzeile, Titel eines Notebooks, eines Dialogs, einer Meldung | `text-title` |
| Frage, Antwort, Text im Feld | `text-body`, ist Standard |
| Dateiname, Button, Tab, Menü | `text-label font-medium` |
| Beleg, Erklärung | `text-label` |
| Format, Seite, Status, Ziffer der Marke | `text-caption` |

## Text

- **Weglassen, was man sieht.** Kein „Dateien“ über den Kacheln, kein „.pdf“ am Namen, kein „PDF“ unter dem Icon, kein „2 Dateien“ im Eingabefeld, kein „Bereit“ an einer bereiten Datei.
- **Nennen, was man nicht sieht:** Fehler mit Grund und nächstem Schritt, und was beim Löschen verloren geht.
- Buttons nennen die Handlung, Hinzufügen reicht das Wort neben dem Plus. Texte duzen.

## Zustände

| Zustand | Aussehen |
| --- | --- |
| Leer | Datei-Icons, ein Satz, die Hauptaktion „Datei“ oder „Notebook“ in `accent`. Die ganze Seite nimmt Dateien an |
| Lädt | Das Zeichen sucht, daneben „Sucht in 3 Dateien“, an der Stelle der Antwort. `role="status"`. Alles Weitere unter [Laden](#laden) |
| Fehler | `TriangleAlert` und Text in `danger`: was los ist und was hilft. Bei Vorübergehendem darunter „Erneut versuchen“. Steht dort, wo er auftrat. `role="alert"` |
| Keine Treffer | `SearchX` und „Dazu steht nichts in deinen Dateien.“ und was man tun kann, in `ink-muted`. Es ist kein Fehler und deshalb nicht rot |
| Seite nicht gefunden oder nicht geladen | `MessagePage`: Rahmen, das Zeichen in `apart`, was los ist, ein Schritt weiter. Der Grund aus dem Server steht nur im Log |

Ein gesperrtes Element sagt, warum. Beispiel: Ohne bereite Datei steht im Eingabefeld „Füge zuerst eine Datei hinzu“.

## Barrierefreiheit

- **Kontrast:** Es gelten nur die Paare aus der [Kontrasttabelle](design-tokens.md#kontraste). Schrift erreicht mindestens 4,5 : 1, Rahmen und Fokus mindestens 3 : 1, ein Test rechnet nach. Schrift wird nie über `opacity` abgeschwächt.
- **Farbe nie allein:** Zitat mit Ziffer, Format und Fehler mit Text, offene Stelle mit Ziffer am Rand.
- **Fokus:** `globals.css` setzt für alles einen Rahmen von 2 px. Wo ein scrollender Bereich ihn abschneiden würde, liegt er mit `-outline-offset-2` innen. Nur das Eingabefeld im Chat zeigt den Fokus am Rahmen: Er wechselt von `line-strong` zu `accent`.
- **Größe:** Jedes Bedienelement hat eine Klickfläche von mindestens 44 × 44 px (`min-h-target`, `size-target`).
- **Tastatur:** Verhalten kommt von Base UI. Was die Maus beim Überfahren zeigt, zeigt auch der Fokus. Scrollende Bereiche sind mit Tab erreichbar.
- **Erzwungene Farben** (Windows-Kontrastdesigns): Flächenfarben fallen weg. Kacheln, gefüllte Buttons, Sprechblasen und Marken haben deshalb einen durchsichtigen Rahmen (`border border-transparent`), der dann sichtbar wird. Die offene Datei wird unterstrichen.
- **Bewegung:** `prefers-reduced-motion` wirkt über die Tokens und braucht in Komponenten keinen eigenen Code. Das Zeichen steht dann still, der Text daneben sagt, was passiert. Der Auftakt zeigt das fertige Zeichen und blendet aus.

## Nur dunkel

Die App ist nur dunkel, einen Umschalter gibt es nicht.

- Auf dunklem Grund ist das Papier das Hellste im Bild. Der Blick geht von selbst zur Quelle, und genau darum geht es.
- Jede Komponente und jedes Kontrastpaar wird nur einmal geprüft. Das passt zum Umfang des Projekts.

Die Farben heißen nach Aufgabe. Ein helles Schema ließe sich über die Variablen nachrüsten.

## Basis-Komponenten

Umfang für [#16](https://github.com/mkj777/everlast-notebook/issues/16), in `src/components`. Base UI liefert Verhalten und ARIA, wir die Gestaltung.

| Komponente | Grundlage in Base UI | Varianten und Zustände |
| --- | --- | --- |
| Kopfzeile | eigenes Markup | `AppHeader`, siehe [Rahmen](#rahmen) |
| Button | `Button` | Hauptaktion (`accent`), Standard (`surface-raised`), auf Flächen ohne Kontrast mit Rahmen (`line-strong`), Löschen (`danger`), nur Symbol. Lädt: Breite und Name bleiben, davor das Zeichen |
| Textfeld, Textarea | `Field`, `Input` | `surface-raised rounded-control` mit Rahmen `line-strong`, mit Fokus `accent`, bei Fehler `danger` mit Text darunter. Label darüber. Nur das Eingabefeld im Chat hat stattdessen ein `aria-label` |
| Dialog | `Dialog` | `max-w-dialog bg-surface p-8 rounded-panel shadow-popup z-dialog`, Hintergrund `overlay` |
| Bestätigungsdialog | `AlertDialog` | Nennt, was verloren geht. Fokus zuerst auf „Abbrechen“ |
| Menü | `Menu` | `bg-surface-raised rounded-control shadow-popup z-popup`, Einträge 44 px hoch, Löschen in `danger` und zuletzt, davor je ein Icon |
| Tabs | `Tabs` | In einer Leiste auf `surface`, gewählt: `ink` auf `surface-raised`, sonst `ink-muted`. Je ein Icon vor dem Wort |
| Popover, Tooltip | `Popover`, `Tooltip` | `bg-surface-raised rounded-control shadow-popup z-popup`. Tooltip nur für Symbole ohne Text. Der Auszug zu einem Zitat steht im Beleg und braucht kein Popover. Unter dem Inhalt eines Popovers kann ein Button stehen |
| Toast | `Toast` | Bestätigung nach einer Aktion, `z-toast`. Steht unten über dem Eingabefeld. Fehler stehen am Ort des Geschehens, nicht im Toast |
| Leerzustand | eigenes Markup | Icon, ein Satz, eine Hauptaktion |
| Dateikachel mit Status | eigenes Markup | siehe [Dateien](#dateien) |
| Streifen „Datei hinzufügen“ | `Button` | `AddFiles`, siehe [Dateien](#dateien) |

Aus dem Chat (#7) kommen `chat.tsx` (Frage, keine Treffer, Fehler, Eingabefeld) und `cited-answer.tsx` (Antwort mit Marken und Belegen) dazu. Aus dem Viewer (#9) kommen `document-header.tsx` (Name, Seite, Blättern, Schließen) und `pdf/` (Seiten, Stellen, pdf.js).
