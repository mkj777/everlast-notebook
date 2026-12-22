# Design-System

Regeln für jede Oberfläche der App. Die Werte stehen in den [Design-Tokens](design-tokens.md). Wie alles zusammen aussieht, zeigt die Musterseite: `pnpm dev` starten, `/dev/tokens` öffnen. Dort lässt sich die App-Ansicht ausprobieren, darunter stehen das Zeichen, jede Animation zum Abspielen und jede Basis-Komponente in ihren Zuständen.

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
| Farbe sitzt auf kleinen Flächen: roter Punkt bei Leica, rote Knöpfe bei Teenage Engineering | Kräftiges Grün gibt es nur an Zitaten, an der Hauptaktion, im Zeichen und als Rahmen um das, was offen ist oder den Fokus hat. Der Knopf zum Senden wird erst grün, wenn etwas im Feld steht |
| Vier bis 63 Wörter pro Bildschirmhöhe bei Teenage Engineering, Vipp, Henge und Linear | Jedes Wort braucht einen Grund, siehe [Text](#text) |
| Linear: Struktur spürt man, man sieht sie nicht | Bereiche trennen sich durch Helligkeit und 8 px Abstand, nicht durch Linien |
| Linear richtet Beschriftungen, Symbole und Buttons streng aneinander aus | Kopfzeilen sind 60 px hoch, Kacheln und Papier beginnen auf derselben Höhe |
| Höhe heißt im Dunklen heller, nicht mehr Schatten (Hallmark, interface-design) | `canvas`, `surface`, `surface-raised`, `surface-hover`. Schatten hat nur, was über der Seite schwebt |
| Was man bedienen kann, muss so aussehen (Web Interface Guidelines) | Bedienbares liegt auf `surface-raised` oder hat einen Rahmen. Buttons sind beschriftet, Symbole allein stehen nur für Schließen, Entfernen, Senden, Blättern, das Menü „Optionen“ und das Profil |

Daran erkennt man einen Verstoß:

- mehr als ein gefüllter grüner Button pro Bereich
- Farbe, die nichts bedeutet, dazu Verläufe, Leuchten, Glas
- eine dritte Fläche in einer Kachel
- Versalien, eine kleine Zeile über einer Überschrift, ein farbiger Strich am linken Rand
- ein Bedienelement, das man erst durch Ausprobieren findet
- ein drehender Kreis, Punkte oder ein Lichtstreifen als Ladeanzeige

## Zeichen

Zwei Linien, Frage und Quelle, schwingen von außen ein und treffen sich an der belegten Stelle. Zusammen ergeben sie ein N wie Notebook. Die Frage ist hell, die Quelle grün, wie im Rest der App.

- **Bau:** Beide Linien sind dieselbe Kurve, um 180° gedreht. In der Mitte gehen sie ohne Knick ineinander über. Davon leben die Animationen: Eine Linie kann auf der Bahn der anderen weiterlaufen.
- **Dateien:** `src/components/mark-path.ts` enthält die Kurven, `mark.tsx` das Zeichen in der App, `mark.svg` das Icon im Browser-Tab. Es hat einen dunklen Grund, damit die helle Linie auch in einem hellen Tab zu sehen ist.
- **Größe:** ab 16 px. Freiraum ringsum mindestens eine Strichstärke.

| Ton | Farben | Wo |
| --- | --- | --- |
| `duo` | `ink` und `accent` | Kopfzeile, Warten, Auftakt |
| `mono` | Schriftfarbe, die Quelle schwächer | Im Button |
| `quiet` | `surface-hover` und `accent-soft` | Groß auf der Login-Seite, solange nichts passiert |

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
| Anmelden | siehe [Login und Logout](#login-und-logout) | | |

- **Auftakt:** Einmal pro Sitzung eines Tabs, auf der ersten Seite. Klick, Taste oder Eingabe überspringen ihn. Er landet auf dem Zeichen mit `landing`. Ist keins zu sehen, blendet er aus.
- **Aus der Schleife heraus:** Endet das Warten, laufen die Linien von dort weiter, wo sie gerade sind. Es gibt keinen Sprung zurück an den Anfang.
- **Überlappen:** Zwei Dinge starten nie gleichzeitig und warten nie ganz aufeinander.
- **Womit:** Reines CSS und SVG. Bewegt werden `transform`, `opacity` und der Versatz der gestrichelten Linie. Nur das Ende der Schleife braucht die Web Animations API.
- **Seitenwechsel:** `<ViewTransition>` von React, wenn ein Element auf beiden Seiten vorkommt.

## Laden

| Was lädt | Anzeige |
| --- | --- |
| Ein Bereich, dessen Aufbau feststeht | Skeleton aus `skeleton.tsx`: Notebooks, Dateien, Chatverlauf, Überblick, Dokument |
| Die Antwort auf eine Frage | `Waiting` mit Zeichen und Text |
| Eine Aktion | Zeichen im Button, der Name bleibt stehen |
| Eine Datei wird verarbeitet | Ihr Icon atmet, der Status steht darunter |

- **Maße:** Ein Skeleton hat die Abstände, Zeilenhöhen und Radien des echten Inhalts. Der Balken ist so hoch wie die Buchstaben, die Zeile so hoch wie die Zeile. Ändert sich eine Komponente, ändert sich ihr Skeleton mit.
- **Kurz laden zeigt nichts:** Die Umrisse blenden erst nach 120 ms ein.
- **Umrisse** sind `surface-hover` und atmen versetzt, so läuft die Bewegung durch den Bereich. Das Dokument bleibt beim Laden dunkel. Eine leere helle Seite wäre das Auffälligste im Bild. Das gilt auch beim Scrollen: Eine Seite wird erst hell, wenn sie gezeichnet ist.
- **Kopfzeilen bleiben stehen.** Was man schon weiß oder schon bedienen kann, wird nicht durch Umrisse ersetzt.

## Landingpage

Zeigt `/` ohne Anmeldung. Mit Anmeldung stehen dort die Notebooks. Sie erklärt in einem Blick, was die App kann, und bleibt klein.

- **Inhalt:** Kopfzeile mit „Anmelden“, ein Satz, drei Schritte, ein Bild der App. Mehr kommt nicht dazu.
- **„Anmelden“ statt „Testen“:** Eine Registrierung gibt es nicht. Der Hinweis „Zugänge legt der Betreiber an.“ steht deshalb gleich unter dem Satz.
- **Überschrift:** auf dem Handy `text-display`, ab `tablet` 64 px. So groß ist Schrift nur hier.
- **Schritte:** je ein Icon in `accent` und wenige Worte, ohne Kachel, denn man kann sie nicht anklicken.
- **Bild:** Füllt den Rest des Fensters und wird unten abgeschnitten. Am Handy zeigt der Ausschnitt die markierte Stelle statt der ganzen, dann unlesbaren App.
- **Bild erneuern,** wenn sich das Notebook sichtbar ändert: lokale Supabase starten, die Umgebungsvariablen wie für die Browsertests setzen, `pnpm build`, dann `pnpm landing:image`. Zu sehen sind nur die Beispieldateien aus dem Repo. Gemini ist nicht nötig.

## Login und Logout

Zwei Bereiche wie in der App: links das große Zeichen, rechts das Formular. Auf dem Handy liegt das Zeichen darüber.

| Zustand | Formular | Zeichen |
| --- | --- | --- |
| Ruhe | | `quiet`, ruht |
| Klick, lädt | Button zeigt das Zeichen, der Name bleibt | wird hell und sucht |
| Falsches Passwort | Beide Felder mit Rahmen in `danger`, eine Meldung darunter. Ihr Platz ist immer frei, nichts rutscht | verblasst, die Linien finden nicht zusammen |
| Erfolg | Die Startseite ist sofort da | wandert in ihre Kopfzeile |

Abmelden kann man sich im [Profil](#profil). Dabei geht das Formular sofort an den Server. Ein Vorhang nimmt die Inhalte aus dem Bild, die Linien laufen auseinander. Antwortet der Server vorher, spielt die Login-Seite den Rest ihres Weges. Holt der Browser die alte Seite über „Zurück“ aus dem Speicher, lädt sie neu und landet beim Login.

## Profil

Ein Button mit dem Icon `UserRound`, 44 × 44 px groß. Er öffnet ein Popover mit der E-Mail-Adresse und „Abmelden“, mehr steht dort nicht.

| Seite | Platz |
| --- | --- |
| Startseite, „Dieses Notebook gibt es nicht“ | Oben rechts |
| Notebook | Unten links in der Seitenleiste mit den Dateien. Er bleibt stehen, wenn die Kacheln scrollen |

- **Wo die Seitenleiste nicht zu sehen ist,** fehlt auch der Button: auf dem Handy im Tab „Chat“, und unter 1200 px, solange ein Dokument offen ist. Chat und Dokument behalten so ihren ganzen Platz.
- **Fokus:** Beim Öffnen geht er auf das Popover, damit ein Screenreader zuerst die Adresse nennt und ein zweites Enter niemanden abmeldet. Tab führt zu „Abmelden“, Escape zurück zum Button.
- **Lange Adressen** brechen um.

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
| ab 375 px | Ein Bereich zur Zeit, oben die Tabs „Dateien“ und „Chat“. Ein Dokument füllt den Bildschirm, das Kreuz führt dorthin zurück, wo man herkam: „Zurück zum Chat“ oder „Zurück zu den Dateien“. Die Zurück-Geste des Handys tut dasselbe |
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

- Jeder Bereich scrollt für sich, das Eingabefeld bleibt unten. Höhen rechnen mit `dvh`, das gleicht die Leisten des Browsers aus.
- **Tastatur:** Das Eingabefeld bleibt darüber. Auf Android verkleinert sie `dvh` (`interactiveWidget` in `layout.tsx`), auf iOS passt `use-above-keyboard.ts` die Höhe an. Nach dem Senden geht sie auf Touchgeräten zu, damit die Antwort Platz hat.
- **Wenig Höhe:** Im Notebook unter 480 px (`short:`) scrollt ein Bereich als Ganzes statt nur die Kacheln. Unter 240 px (`tiny:`) fallen Tabs und Kopf des Chats weg, damit das Eingabefeld passt.
- **Rand der Seite:** `p-safe`, also 8 px oder so viel, wie Kerbe und Home-Leiste brauchen.
- Kein waagerechtes Scrollen. Rasterspalten sind `minmax(0, 1fr)` (`grid-cols-1`), lange Dateinamen brechen in der Kachel um und werden in der Kopfzeile gekürzt.
- Abstände zwischen Geschwistern kommen aus `gap` am Elternelement. Je weiter zwei Dinge auseinandergehören, desto größer: 8 px zwischen Belegen, 16 px zwischen Frage und Antwort, 40 px zur nächsten Frage.

## Notebooks

- **Liste:** Eine Zeile pro Notebook in der Lesespalte, die zuletzt geänderten zuerst: Titel, darunter Zahl der Dateien und Datum. Die ganze Zeile öffnet das Notebook. „Neues Notebook“ steht neben der Überschrift, im Leerzustand darunter.
- **Optionen:** Drei Punkte öffnen ein Menü mit „Umbenennen“ und „Löschen“, in der Liste und im Notebook.
- **Umbenennen:** Das Feld ersetzt den Titel an seiner Stelle. Enter oder Verlassen speichert, Escape bricht ab. Im Notebook öffnet es auch ein Klick auf den Titel. Bei einem Fehler bleibt es offen, die Meldung steht darunter.
- **Name von selbst:** „Unbenanntes Notebook“ heißt nach der ersten Datei, sobald sie zusammengefasst ist. Der Titel wechselt ohne Hinweis. Ein selbst vergebener Name bleibt immer.
- **Löschen:** Der Dialog nennt Titel und Zahl der Dateien. Klappt es nicht, bleibt er offen und das Notebook erhalten.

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
- **Antwort ist nur Text.** Absätze und Listen bleiben, Markdown, HTML, Links und Bilder gibt es nicht. Sie könnten aus einer fremden Datei stammen.
- **Belege** unter der Antwort, einer pro Stelle: Ziffer, Auszug in einer Zeile, darunter Datei und Seite. Der Auszug ist der Satz, der die Aussage stützt. Eine Seite gibt es nur beim PDF.
- **Eingabefeld:** Wächst mit dem Text. Enter sendet, Umschalt und Enter macht eine neue Zeile. Rechts steht, wie viele Dateien bereit sind, bei einer zu langen Frage die Zahl der Zeichen. Solange eine Antwort läuft, kann man schreiben, aber nicht senden.
- **Überblick:** Steht über dem Verlauf in der Lesespalte, ohne Kasten, Überschrift oder Button. Eine Datei bekommt zwei bis drei Sätze. Ab zwei Dateien steht pro Datei der Name und darunter ihr Thema in `ink-muted`, nach fünf „und 3 weitere Dateien“. Er scrollt mit dem Verlauf weg.
- **Leer:** Das Zeichen in `quiet` und „Was möchtest du wissen?“. Nur ohne Überblick, also ohne Datei oder wenn die Zusammenfassung nicht geklappt hat. Einen Fehler zeigt die App dann nicht, denn fragen kann man trotzdem.
- **Verlauf leeren:** Papierkorb oben rechts im Chat, sobald es etwas zu leeren gibt. Vorher fragt die App nach. Geht auch, während eine Antwort läuft: Sie verfällt, und man kann gleich neu fragen.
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
| Lädt | Das Zeichen sucht, daneben „Sucht in 3 Dateien“, an der Stelle der Antwort. `role="status"`. Alles Weitere unter [Laden](#laden) |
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
| Button | `Button` | Hauptaktion (`accent`), Standard (`surface-raised`), auf Flächen ohne Kontrast mit Rahmen (`line-strong`), Löschen (`danger`), nur Symbol. Lädt: Breite und Name bleiben, davor das Zeichen |
| Textfeld, Textarea | `Field`, `Input` | `surface-raised rounded-control` mit Rahmen `line-strong`, mit Fokus `accent`, bei Fehler `danger` mit Text darunter. Label darüber. Nur das Eingabefeld im Chat hat stattdessen ein `aria-label` |
| Dialog | `Dialog` | `max-w-dialog bg-surface p-8 rounded-panel shadow-popup z-dialog`, Hintergrund `overlay` |
| Bestätigungsdialog | `AlertDialog` | Nennt, was verloren geht. Fokus zuerst auf „Abbrechen“ |
| Menü | `Menu` | `bg-surface-raised rounded-control shadow-popup z-popup`, Einträge 44 px hoch, Löschen in `danger` und zuletzt, davor je ein Icon aus `lucide-react` |
| Tabs | `Tabs` | In einer Leiste auf `surface`, gewählt: `ink` auf `surface-raised`, sonst `ink-muted` |
| Popover, Tooltip | `Popover`, `Tooltip` | `bg-surface-raised rounded-control shadow-popup z-popup`. Tooltip nur für Symbole ohne Text. Der Auszug zu einem Zitat steht im Beleg und braucht kein Popover. Unter dem Inhalt eines Popovers kann ein Button stehen |
| Toast | `Toast` | Bestätigung nach einer Aktion, `z-toast`. Steht unten über dem Eingabefeld. Fehler stehen am Ort des Geschehens, nicht im Toast |
| Leerzustand | eigenes Markup | Icon, ein Satz, eine Hauptaktion |
| Dateikachel mit Status | eigenes Markup | siehe [Dateien](#dateien) |

Aus dem Chat (#7) kommen `chat.tsx` (Frage, keine Treffer, Fehler, Eingabefeld) und `cited-answer.tsx` (Antwort mit Marken und Belegen) dazu. Aus dem Viewer (#9) kommen `document-header.tsx` (Name, Seite, Blättern, Schließen) und `pdf/` (Seiten, Stellen, pdf.js).
